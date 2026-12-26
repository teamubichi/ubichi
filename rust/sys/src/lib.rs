use bincode::{Decode, Encode, config};
use cdrom::reader::CdRom;
use gb_core::api::{BootRoms, GameBoyEmulator, GameBoyEmulatorConfig};
use gba_core::api::{GameBoyAdvanceEmulator, GbaAudioConfig, GbaEmulatorConfig};
use genesis_config::*;
use genesis_core::api::GenesisHardware;
use genesis_core::GenesisEmulator;
use jgenesis_common::frontend::*;
use jgenesis_common::input::Player;
use nes_core::api::{NesEmulator, NesEmulatorConfig};
use pce_core::api::{PcEngineEmulator, PceEmulatorConfig};
use smsgg_core::{SmsGgEmulator, SmsGgEmulatorConfig, SmsGgHardware};
use snes_core::api::{CoprocessorRoms, SnesEmulator, SnesEmulatorConfig};
use std::cell::UnsafeCell;
use std::collections::BTreeMap;
use std::num::{NonZeroU16, NonZeroU32, NonZeroU64};

#[link(wasm_import_module = "env")]
unsafe extern "C" {
    fn entropy(at: *mut u8, length: usize);
    fn report(at: *const u8, length: usize);
}
#[unsafe(no_mangle)]
unsafe extern "Rust" fn __getrandom_v03_custom(at: *mut u8, length: usize) -> Result<(), getrandom::Error> {
    unsafe { entropy(at, length) };
    Ok(())
}

#[derive(Default)]
struct Screen { pixels: Vec<Color>, width: u32, height: u32, aspect: f64, fps: f64, skip: bool }
impl Renderer for Screen {
    type Err = String;
    fn render_frame(&mut self, frame: &[Color], size: FrameSize, timing: FrameTiming, options: RenderFrameOptions) -> Result<(), String> {
        self.fps = timing.average_fps;
        if self.skip { return Ok(()) }
        self.pixels.clear();
        self.pixels.extend(frame[..size.len() as usize].iter().map(|c| Color { a: 255, ..*c }));
        (self.width, self.height) = (size.width, size.height);
        self.aspect = options.pixel_aspect_ratio.map_or(1.0, f64::from);
        Ok(())
    }
}
#[derive(Default)]
struct Sound(Vec<f32>);
impl AudioOutput for Sound {
    type Err = String;
    #[inline]
    fn push_sample(&mut self, l: f64, r: f64) -> Result<(), String> {
        if self.0.len() < 1 << 16 { self.0.extend_from_slice(&[l as f32, r as f32]) }
        Ok(())
    }
}
#[derive(Default)]
struct Saves { files: BTreeMap<String, Vec<u8>>, dirty: bool }
impl SaveWriter for Saves {
    type Err = String;
    fn load_bytes(&mut self, name: &str) -> Result<Vec<u8>, String> { self.files.get(name).cloned().ok_or_else(String::new) }
    fn persist_bytes(&mut self, name: &str, bytes: &[u8]) -> Result<(), String> {
        if self.files.get(name).is_none_or(|old| old != bytes) { self.files.insert(name.into(), bytes.to_vec()); self.dirty = true }
        Ok(())
    }
    fn load_serialized<D: Decode<()>>(&mut self, name: &str) -> Result<D, String> { unpack(&self.load_bytes(name)?) }
    fn persist_serialized<E: Encode>(&mut self, name: &str, data: E) -> Result<(), String> { let bytes = pack(data)?; self.persist_bytes(name, &bytes) }
}
fn pack<E: Encode>(data: E) -> Result<Vec<u8>, String> { bincode::encode_to_vec(data, config::standard()).map_err(|e| e.to_string()) }
fn unpack<D: Decode<()>>(bytes: &[u8]) -> Result<D, String> { bincode::decode_from_slice(bytes, config::standard()).map(|x| x.0).map_err(|e| e.to_string()) }

trait Console {
    fn frame(&mut self, screen: &mut Screen, sound: &mut Sound, saves: &mut Saves) -> Result<(), String>;
    fn press(&mut self, player: Player, held: u32);
    fn rate(&mut self, rate: u64);
    fn reset(&mut self, saves: &mut Saves);
    fn state(&self) -> Result<Vec<u8>, String>;
    fn restore(&mut self, state: &[u8]) -> Result<(), String>;
}
struct Runner<E: EmulatorTrait> { core: E, inputs: E::Inputs, buttons: &'static [(u32, E::Button)] }
impl<E: EmulatorTrait> Console for Runner<E> {
    fn frame(&mut self, screen: &mut Screen, sound: &mut Sound, saves: &mut Saves) -> Result<(), String> {
        let mut poller = ConstantInputPoller(&self.inputs);
        while self.core.tick(screen, sound, &mut poller, saves).map_err(|e| e.to_string())? != TickEffect::FrameRendered {}
        Ok(())
    }
    fn press(&mut self, player: Player, held: u32) { for &(bit, button) in self.buttons { self.inputs.set_field(button, player, held >> bit & 1 != 0) } }
    fn rate(&mut self, rate: u64) { self.core.update_audio_output_frequency(rate) }
    fn reset(&mut self, saves: &mut Saves) { self.core.hard_reset(saves) }
    fn state(&self) -> Result<Vec<u8>, String> { pack(self.core.to_save_state()) }
    fn restore(&mut self, state: &[u8]) -> Result<(), String> { self.core.load_state(unpack(state)?); Ok(()) }
}
macro_rules! pad {
    ($kind:ty: $($bit:literal $button:ident),*) => { &[(4, <$kind>::Up), (5, <$kind>::Down), (6, <$kind>::Left), (7, <$kind>::Right), $(($bit, <$kind>::$button)),*] };
}
fn on<E: EmulatorTrait>(core: E, buttons: &'static [(u32, E::Button)]) -> Box<dyn Console> { Box::new(Runner { core, inputs: E::Inputs::default(), buttons }) }
fn text(error: impl ToString) -> String { error.to_string() }

fn genesis() -> GenesisEmulatorConfig {
    GenesisEmulatorConfig {
        sega_cd: SegaCdEmulatorConfig {
            pcm_interpolation: PcmInterpolation::default(), enable_ram_cartridge: true, load_disc_into_ram: true,
            disc_drive_speed: NonZeroU16::MIN, sub_cpu_divider: NonZeroU64::new(segacd_core::api::DEFAULT_SUB_CPU_DIVIDER).unwrap(),
            pcm_lpf_enabled: false, pcm_lpf_cutoff: segacd_core::DEFAULT_PCM_LPF_CUTOFF, apply_genesis_lpf_to_pcm: false, apply_genesis_lpf_to_cd_da: false,
            pcm_enabled: true, cd_audio_enabled: true, pcm_volume_adjustment_db: 0.0, cd_volume_adjustment_db: 0.0,
        },
        sega_32x: Sega32XEmulatorConfig {
            sh2_clock_multiplier: NATIVE_SH2_MULTIPLIER as f64, video_out: S32XVideoOut::default(), darken_genesis_colors: true, color_tint: S32XColorTint::default(),
            show_high_priority: true, show_low_priority: true, void_color: S32XVoidColor::default(), apply_genesis_lpf_to_pwm: false,
            pwm_resampling: S32XPwmResampling::default(), pwm_enabled: true, pwm_volume_adjustment_db: 0.0,
        },
        forced_region: None, pretend_to_be_region: None, allow_opposing_joypad_directions: false, mega_mouse_sensitivity: 1.0, auto_3_button_mode: true,
        aspect_ratio: GenesisAspectRatio::default(), force_square_pixels_in_h40: false, adjust_aspect_ratio_in_2x_resolution: true, anamorphic_widescreen: false,
        remove_sprite_limits: false, m68k_clock_divider: NATIVE_M68K_DIVIDER, non_linear_color_scale: true, deinterlace: true,
        render_vertical_border: false, render_horizontal_border: false, plane_a_enabled: true, plane_b_enabled: true, sprites_enabled: true, window_enabled: true,
        quantize_ym2612_output: true, emulate_ym2612_ladder_effect: true, opn2_busy_behavior: Opn2BusyBehavior::default(),
        genesis_lpf_enabled: true, genesis_lpf_cutoff: MODEL_1_VA2_LPF_CUTOFF, ym2612_2nd_lpf_enabled: false, ym2612_2nd_lpf_cutoff: MODEL_2_2ND_LPF_CUTOFF,
        ym2612_channels_enabled: [true; 6], psg_channels_enabled: [true; 4], ym2612_enabled: true, psg_enabled: true,
        ym2612_volume_adjustment_db: 0.0, psg_volume_adjustment_db: 0.0, cheat_codes: vec![],
    }
}
fn open(system: u32, rom: Vec<u8>, bios: Vec<u8>, saves: &mut Saves) -> Result<Box<dyn Console>, String> {
    Ok(match system {
        0 => on(NesEmulator::create(rom, NesEmulatorConfig {
            forced_timing_mode: None, aspect_ratio: Default::default(), palette: Default::default(), ntsc_crop_vertical_overscan: true, overscan: Default::default(),
            emulate_ntsc_output: false, remove_sprite_limit: false, pal_black_border: false, silence_ultrasonic_triangle_output: false,
            audio_resampler: Default::default(), audio_refresh_rate_adjustment: true, allow_opposing_joypad_directions: false, dma_dummy_joy_reads: false,
        }, saves).map_err(text)?, pad!(nes_config::NesButton: 8 A, 0 B, 3 Start, 2 Select)),
        1 => on(SnesEmulator::create(rom, SnesEmulatorConfig {
            forced_timing_mode: None, initial_ram: Default::default(), aspect_ratio: Default::default(), deinterlace: true, audio_interpolation: Default::default(),
            audio_60hz_hack: true, gsu_overclock_factor: NonZeroU64::MIN, allow_opposing_joypad_directions: false, mouse_sensitivity: 1.0,
        }, CoprocessorRoms::none(), saves).map_err(text)?, pad!(snes_config::SnesButton: 8 A, 0 B, 9 X, 1 Y, 10 L, 11 R, 3 Start, 2 Select)),
        2 | 3 | 4 => {
            const PAD: &[(u32, GenesisButton)] = pad!(GenesisButton: 1 A, 0 B, 8 C, 10 X, 9 Y, 11 Z, 3 Start, 2 Mode);
            let core = if system == 4 {
                if bios.is_empty() { return Err("Sega CD games need a Sega CD BIOS file.".into()) }
                let mut disc = CdRom::open_chd_in_memory(rom).map_err(text)?;
                let hardware = if segacd_core::is_cd_32x_disc(&mut disc) { GenesisHardware::SegaCd32X } else { GenesisHardware::SegaCd };
                GenesisEmulator::create(hardware, None, Some(bios), Some(disc), genesis(), saves)
            } else {
                GenesisEmulator::create(if system == 3 { GenesisHardware::Sega32X } else { GenesisHardware::Standalone }, Some(rom), None, None, genesis(), saves)
            };
            on(core.map_err(text)?, PAD)
        }
        5 | 6 => on(SmsGgEmulator::create(Some(rom), None, if system == 6 { SmsGgHardware::GameGear } else { SmsGgHardware::MasterSystem }, SmsGgEmulatorConfig {
            sms_timing_mode: Default::default(), sms_model: Default::default(), forced_psg_version: None, sms_aspect_ratio: Default::default(), gg_aspect_ratio: Default::default(),
            forced_region: None, remove_sprite_limit: false, sms_crop_left_border: false, sms_crop_vertical_border: true, gg_frame_blending: false, gg_use_sms_resolution: false,
            psg_channels_enabled: [true; 4], fm_sound_unit_enabled: true, z80_divider: NonZeroU32::new(smsgg_core::NATIVE_Z80_DIVIDER).unwrap(),
            allow_opposing_joypad_directions: false, cheat_codes: vec![],
        }, saves), pad!(smsgg_config::SmsGgButton: 0 Button1, 8 Button2, 3 Pause)),
        7 => on(GameBoyEmulator::create(rom, BootRoms { dmg: None, cgb: None }, GameBoyEmulatorConfig {
            force_dmg_mode: false, force_cgb_mode: false, pretend_to_be_gba: false, aspect_ratio: Default::default(), gb_palette: Default::default(),
            gb_custom_palette: [(255, 255, 255), (170, 170, 170), (85, 85, 85), (0, 0, 0)], gbc_color_correction: ColorCorrection::None, frame_blending: false,
            audio_resampler: Default::default(), allow_opposing_joypad_directions: false,
        }, saves).map_err(text)?, pad!(gb_config::GameBoyButton: 8 A, 0 B, 3 Start, 2 Select)),
        8 => on(GameBoyAdvanceEmulator::create(rom, bios, GbaEmulatorConfig {
            skip_bios_animation: true, aspect_ratio: Default::default(), color_correction: ColorCorrection::None, frame_blending: false, forced_save_memory_type: None,
            allow_opposing_joypad_directions: false, audio: GbaAudioConfig::default(),
        }, saves).map_err(text)?, pad!(gba_config::GbaButton: 8 A, 0 B, 10 L, 11 R, 3 Start, 2 Select)),
        9 => on(PcEngineEmulator::create(rom, None, PceEmulatorConfig {
            load_disc_into_ram: true, always_emulate_cd_rom: false, region: Default::default(), system_card_model: Default::default(),
            cpu_fast_clock_divider: NonZeroU64::new(pce_config::NATIVE_FAST_CPU_DIVIDER).unwrap(), aspect_ratio: Default::default(), palette: Default::default(),
            crop_overscan: true, remove_sprite_limits: false, quantize_adpcm_output: true, psg_audio_resampler: Default::default(), psg_channels_enabled: [true; 6],
            psg_enabled: true, cd_da_enabled: true, adpcm_enabled: true, psg_volume_adjustment_db: 0.0, cd_da_volume_adjustment_db: 0.0, adpcm_volume_adjustment_db: 0.0,
            input_device: Default::default(), turbo_tap_connected: [true, true, false, false, false], turbo_tap_gamepad_types: Default::default(),
            allow_opposing_joypad_directions: false, allow_simultaneous_run_select: false,
        }, saves), pad!(pce_config::PceButton: 8 Button1, 0 Button2, 1 Button3, 9 Button4, 10 Button5, 11 Button6, 3 Run, 2 Select)),
        _ => return Err("This system is not supported.".into()),
    })
}

#[derive(Default)]
struct Machine { console: Option<Box<dyn Console>>, screen: Screen, sound: Sound, saves: Saves, out: Vec<u8> }
struct Slot(UnsafeCell<Option<Machine>>);
unsafe impl Sync for Slot {}
static MACHINE: Slot = Slot(UnsafeCell::new(None));
fn machine() -> &'static mut Machine { unsafe { (*MACHINE.0.get()).get_or_insert_with(Machine::default) } }
fn say(message: &str) { unsafe { report(message.as_ptr(), message.len()) } }
fn done(result: Result<(), String>) -> i32 { match result { Ok(()) => 1, Err(message) => { say(&message); 0 } } }
unsafe fn own(at: *mut u8, length: usize) -> Vec<u8> { if length == 0 { vec![] } else { unsafe { Vec::from_raw_parts(at, length, length) } } }

#[unsafe(no_mangle)] pub extern "C" fn alloc(length: usize) -> *mut u8 { let mut data = std::mem::ManuallyDrop::new(vec![0u8; length].into_boxed_slice()); data.as_mut_ptr() }
#[unsafe(no_mangle)] pub unsafe extern "C" fn load(system: u32, rom: *mut u8, rom_length: usize, bios: *mut u8, bios_length: usize, save: *mut u8, save_length: usize, rate: u32) -> i32 {
    std::panic::set_hook(Box::new(|info| say(&info.to_string())));
    let (rom, bios, save) = unsafe { (own(rom, rom_length), own(bios, bios_length), own(save, save_length)) };
    let m = machine();
    *m = Machine::default();
    m.saves.files = unpack(&save).unwrap_or_default();
    done(open(system, rom, bios, &mut m.saves).map(|mut console| { console.rate(rate.into()); m.console = Some(console) }))
}
#[unsafe(no_mangle)] pub extern "C" fn frame(first: u32, second: u32, skip: i32) -> i32 {
    let m = machine();
    let Some(console) = m.console.as_mut() else { return 0 };
    console.press(Player::One, first);
    if second != u32::MAX { console.press(Player::Two, second) }
    m.sound.0.clear();
    m.screen.skip = skip != 0;
    jgenesis_common::skip_frame(m.screen.skip);
    done(console.frame(&mut m.screen, &mut m.sound, &mut m.saves))
}
#[unsafe(no_mangle)] pub extern "C" fn set_rate(rate: u32) { if let Some(console) = machine().console.as_mut() { console.rate(rate.into()) } }
#[unsafe(no_mangle)] pub extern "C" fn reset() { let m = machine(); if let Some(console) = m.console.as_mut() { console.reset(&mut m.saves) } }
#[unsafe(no_mangle)] pub extern "C" fn pixels() -> *const Color { machine().screen.pixels.as_ptr() }
#[unsafe(no_mangle)] pub extern "C" fn width() -> u32 { machine().screen.width }
#[unsafe(no_mangle)] pub extern "C" fn height() -> u32 { machine().screen.height }
#[unsafe(no_mangle)] pub extern "C" fn aspect() -> f64 { machine().screen.aspect }
#[unsafe(no_mangle)] pub extern "C" fn fps() -> f64 { machine().screen.fps }
#[unsafe(no_mangle)] pub extern "C" fn samples() -> *const f32 { machine().sound.0.as_ptr() }
#[unsafe(no_mangle)] pub extern "C" fn sample_count() -> usize { machine().sound.0.len() }
#[unsafe(no_mangle)] pub extern "C" fn out() -> *const u8 { machine().out.as_ptr() }
#[unsafe(no_mangle)] pub extern "C" fn save() -> usize {
    let m = machine();
    if !std::mem::take(&mut m.saves.dirty) { return 0 }
    m.out = pack(&m.saves.files).unwrap_or_default();
    m.out.len()
}
#[unsafe(no_mangle)] pub extern "C" fn save_state() -> usize {
    let m = machine();
    let Some(console) = m.console.as_ref() else { return 0 };
    match console.state() { Ok(state) => { m.out = state; m.out.len() } Err(message) => { say(&message); 0 } }
}
#[unsafe(no_mangle)] pub unsafe extern "C" fn load_state(at: *mut u8, length: usize) -> i32 {
    let state = unsafe { own(at, length) };
    machine().console.as_mut().map_or(0, |console| done(console.restore(&state)))
}
