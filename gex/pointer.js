export function canvasPoint(canvas, x, y) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.round((x - rect.left) * (canvas.offsetWidth || canvas.width || rect.width) / (rect.width || 1)),
    y: Math.round((y - rect.top) * (canvas.offsetHeight || canvas.height || rect.height) / (rect.height || 1)),
  };
}
