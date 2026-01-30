const clearCanvas = (ctx) => {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
};

const lineChart = (canvas, data = [], options = {}) => {
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  clearCanvas(ctx);
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const padding = 20;

  ctx.strokeStyle = options.color || "#5b6bff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  data.forEach((value, index) => {
    const x = padding + (index / (data.length - 1 || 1)) * (width - padding * 2);
    const y = height - padding - ((value - min) / (max - min || 1)) * (height - padding * 2);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
};

const barChart = (canvas, data = [], labels = [], options = {}) => {
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  clearCanvas(ctx);
  const max = Math.max(...data, 1);
  const barWidth = (width - 40) / data.length;

  data.forEach((value, index) => {
    const x = 20 + index * barWidth;
    const barHeight = (value / max) * (height - 40);
    ctx.fillStyle = options.colors?.[index] || "#94a3b8";
    ctx.fillRect(x, height - barHeight - 20, barWidth - 8, barHeight);
  });
};

const donutChart = (canvas, data = [], colors = []) => {
  const ctx = canvas.getContext("2d");
  const total = data.reduce((acc, val) => acc + val, 0) || 1;
  clearCanvas(ctx);
  let start = -Math.PI / 2;
  data.forEach((value, index) => {
    const slice = (value / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.strokeStyle = colors[index] || "#5b6bff";
    ctx.lineWidth = 20;
    ctx.arc(canvas.width / 2, canvas.height / 2, 60, start, start + slice);
    ctx.stroke();
    start += slice;
  });
};

export { lineChart, barChart, donutChart };
