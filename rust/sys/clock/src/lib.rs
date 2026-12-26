pub struct Date;
#[link(wasm_import_module = "env")]
unsafe extern "C" { safe fn clock() -> f64; }
impl Date { #[must_use] pub fn now() -> f64 { clock() } }
