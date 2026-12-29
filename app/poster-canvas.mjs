function coverageLabel(ratio){return '未计价 '+(ratio>0.999 && ratio<1?'<0.1':((1-ratio)*100).toFixed(1))+'%'}
function formatTokens(value) {
  const amount = Number(value) || 0;
  if (amount >= 1_000_000_000) return `${(amount / 1_000_000_000).toFixed(amount >= 10_000_000_000 ? 0 : 1)}B`;
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(amount >= 10_000_000 ? 0 : 1)}M`;
  if (amount >= 1_000) return `${(amount / 1_000).toFixed(amount >= 10_000 ? 0 : 1)}K`;
  return Math.round(amount).toLocaleString('zh-CN');
}

function reportDelta(current, previous) {
  if (!previous) return current ? { text: '上期无数据', className: 'is-up' } : { text: '暂无变化', className: '' };
  const value = (current - previous) / previous * 100;
  return { text: `${value >= 0 ? '+' : ''}${value.toFixed(1)}% 较上期`, className: value > 0 ? 'is-up' : value < 0 ? 'is-down' : '' };
}

function reportDate(value, includeYear = false) {
  return new Intl.DateTimeFormat('zh-CN', { ...(includeYear ? { year: 'numeric' } : {}), month: 'short', day: 'numeric' }).format(value);
}

function formatUsd(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value || 0));
}

function posterRoundedRect(context, x, y, width, height, radius, fill) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fillStyle = fill;
  context.fill();
}

function posterEllipsis(context, value, maxWidth) {
  const text = String(value || '—');
  if (context.measureText(text).width <= maxWidth) return text;
  let fitted = text;
  while (fitted.length > 1 && context.measureText(`${fitted}…`).width > maxWidth) fitted = fitted.slice(0, -1);
  return `${fitted}…`;
}

export function createUsagePoster(state){ const {aggregate,projects,models,tasks,timeline,rangeLabel,sourceName}=state;
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 1600;
  const context = canvas.getContext('2d');
  const colors = {
    bg: '#f3f5f2', panel: '#ffffff', ink: '#111815', muted: '#68736d', line: '#dce2dd',
    green: '#087f5b', greenSoft: '#dff3e9', blue: '#2563a9', coral: '#c65d18', violet: '#6950a1', lime: '#b7df4b'
  };
  const font = '"Segoe UI", "Microsoft YaHei", sans-serif';
  const mono = '"Cascadia Code", Consolas, monospace';
  context.fillStyle = colors.bg;
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.drawImage(document.querySelector("header img"),68,48,62,62);
  context.fillStyle = colors.ink;
  context.font = `700 30px ${font}`;
  context.fillText('Dual Codex', 146, 91);
  context.fillStyle = colors.muted;
  context.font = `400 17px ${font}`;
  context.textAlign = 'right';
  context.fillText(new Date(state.usageData?.generatedAt || Date.now()).toLocaleString('zh-CN'), 1128, 88);
  context.textAlign = 'left';

  posterRoundedRect(context, 72, 145, 170, 46, 23, colors.ink);
  context.fillStyle = colors.panel;
  context.font = `650 18px ${font}`;
  context.textAlign = 'center';
  context.fillText(rangeLabel, 157, 175, 152);
  context.textAlign = 'left';
  context.fillStyle = colors.muted;
  context.font = `500 18px ${font}`;
  context.fillText(posterEllipsis(context, sourceName, 600), 266, 176);

  context.fillStyle = colors.ink;
  context.font = `700 48px ${font}`;
  context.fillText(posterEllipsis(context,sourceName,760)+" · 用量概览",72,292);
  context.font = `750 104px ${font}`;
  context.fillStyle = colors.green;
  const tokenText = formatTokens(aggregate.total);
  context.fillText(tokenText, 68, 426);
  const tokenWidth = context.measureText(tokenText).width;
  context.fillStyle = colors.ink;
  context.font = `600 43px ${font}`;
  context.fillText('tokens', Math.min(900, 86 + tokenWidth), 416);
  context.fillStyle = colors.muted;
  context.font = `400 19px ${font}`;
  context.fillText(`${aggregate.turns.toLocaleString('zh-CN')} 回合  ·  ${aggregate.calls.toLocaleString('zh-CN')} 次模型调用  ·  输入 ${formatTokens(aggregate.input)}  ·  输出 ${formatTokens(aggregate.output)}`, 72, 476);

  const stats = [
    ['缓存命中率', `${(aggregate.cacheRate * 100).toFixed(1)}%`, colors.green],
    [aggregate.coverage<1 ? 'API 估算 · '+coverageLabel(aggregate.coverage) : 'API 等价预计成本', aggregate.coverage ? formatUsd(aggregate.cost) : '暂无价格', colors.coral],
    ['活跃项目', String(aggregate.projects), colors.violet]
  ];
  stats.forEach((stat, index) => {
    const x = 72 + index * 352;
    if (index) { context.fillStyle = colors.line; context.fillRect(x - 25, 526, 1, 112); }
    context.fillStyle = stat[2];
    context.fillRect(x, 534, 34, 6);
    context.fillStyle = colors.muted;
    context.font = `400 16px ${font}`;
    context.fillText(stat[0], x, 577);
    context.fillStyle = colors.ink;
    context.font = `700 36px ${font}`;
    context.fillText(stat[1], x, 623);
  });

  posterRoundedRect(context, 52, 690, 1096, 500, 20, colors.panel);
  context.fillStyle = colors.ink;
  context.font = `700 26px ${font}`;
  context.fillText(state.usageRange === 'today' ? '今天的 Token 节奏' : 'Token 使用节奏', 86, 750);
  const legend = [['缓存', colors.blue], ['新输入', colors.green], ['输出', colors.coral]];
  let legendX = 790;
  context.font = `400 14px ${font}`;
  legend.forEach(([label, color]) => {
    context.fillStyle = color;
    context.fillRect(legendX, 739, 10, 10);
    context.fillStyle = colors.muted;
    context.fillText(label, legendX + 17, 750);
    legendX += 94;
  });

  const chart = { x: 126, y: 800, w: 936, h: 300 };
  const max = Math.max(1, ...timeline.map(bucket => bucket.cached + bucket.uncached + bucket.output));
  for (let tick = 0; tick <= 3; tick += 1) {
    const y = chart.y + chart.h - chart.h * tick / 3;
    context.fillStyle = colors.line;
    context.fillRect(chart.x, y, chart.w, 1);
    context.fillStyle = colors.muted;
    context.font = `400 13px ${font}`;
    context.textAlign = 'right';
    context.fillText(formatTokens(max * tick / 3), chart.x - 12, y + 5);
  }
  context.textAlign = 'left';
  if (!timeline.length) {
    context.fillStyle = colors.muted;
    context.font = `500 22px ${font}`;
    context.textAlign = 'center';
    context.fillText('当前筛选范围暂无数据', chart.x + chart.w / 2, chart.y + chart.h / 2);
    context.textAlign = 'left';
  } else {
    const slot = chart.w / timeline.length;
    const barWidth = Math.max(16, Math.min(44, slot * .58));
    const labelStep = Math.max(1, Math.ceil(timeline.length / 6));
    timeline.forEach((bucket, index) => {
      const x = chart.x + index * slot + (slot - barWidth) / 2;
      let bottom = chart.y + chart.h;
      [[bucket.cached, colors.blue], [bucket.uncached, colors.green], [bucket.output, colors.coral]].forEach(([value, color]) => {
        const height = chart.h * value / max;
        bottom -= height;
        if (height > 0) posterRoundedRect(context, x, bottom, barWidth, Math.max(2, height), 3, color);
      });
      if ((index % labelStep === 0 && (slot > 100 || index < timeline.length - 2)) || index === timeline.length - 1) {
        context.fillStyle = colors.muted;
        context.font = `400 12px ${font}`;
        context.textAlign = 'center';
        context.fillText(bucket.label, x + barWidth / 2, chart.y + chart.h + 30);
      }
    });
    context.textAlign = 'left';
  }

  context.fillStyle = colors.ink;
  context.font = `700 24px ${font}`;
  context.fillText('这段时间的主角', 72, 1272);
  const highlights = [
    ['主要项目', projects[0]?.label || '—', projects[0] ? `${(projects[0].total / Math.max(1, aggregate.total) * 100).toFixed(1)}%` : ''],
    ['主要模型', models[0]?.label || '—', models[0] ? formatTokens(models[0].total) : ''],
    ['最大任务', tasks[0]?.id?.slice(-8) || '—', tasks[0] ? formatTokens(tasks[0].total) : '']
  ];
  highlights.forEach((item, index) => {
    const x = 72 + index * 352;
    posterRoundedRect(context, x, 1310, 320, 132, 14, colors.panel);
    context.fillStyle = [colors.blue, colors.green, colors.violet][index];
    context.fillRect(x + 20, 1332, 27, 5);
    context.fillStyle = colors.muted;
    context.font = `400 15px ${font}`;
    context.fillText(item[0], x + 20, 1371);
    context.fillStyle = colors.ink;
    context.font = index === 1 ? `650 21px ${mono}` : `650 23px ${font}`;
    context.fillText(posterEllipsis(context, item[1], 178), x + 20, 1408);
    context.fillStyle = colors.muted;
    context.font = `400 14px ${font}`;
    context.textAlign = 'right';
    context.fillText(item[2], x + 298, 1408);
    context.textAlign = 'left';
  });

  const filters=state.filters;
  context.fillStyle = colors.muted;
  context.font = `400 14px ${font}`;
  context.fillText(posterEllipsis(context,filters || '全部模型 · 全部项目',1050), 72, 1510);
  context.fillText('数据来自本地 Codex 日志 · 按标准 API 价格估算，仅计已定价用量', 72, 1546);
  context.textAlign = 'right';
  context.fillText('local profiles & usage · Dual Codex', 1128, 1546);
  context.textAlign = 'left';
  return canvas;
}

export function createPeriodReportPoster(state){const report=state.report;
  const periodLabel = state.reportPeriod === 'month' ? '月报' : '周报';
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 1600;
  const context = canvas.getContext('2d');
  const colors = { bg: '#f3f5f2', panel: '#ffffff', ink: '#111815', muted: '#68736d', line: '#dce2dd', green: '#087f5b', blue: '#2563a9', coral: '#c65d18', violet: '#6950a1', lime: '#b7df4b' };
  const font = '"Segoe UI", "Microsoft YaHei", sans-serif';
  const mono = '"Cascadia Code", Consolas, monospace';
  context.fillStyle = colors.bg;
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.drawImage(document.querySelector("header img"),68,48,62,62);
  context.fillStyle = colors.ink;
  context.font = `700 30px ${font}`;
  context.fillText('Dual Codex', 146, 91);
  context.fillStyle = colors.muted;
  context.font = `400 17px ${font}`;
  context.textAlign = 'right';
  context.fillText(posterEllipsis(context,state.sourceName,620), 1128, 88);
  context.textAlign = 'left';

  posterRoundedRect(context, 72, 145, 128, 46, 23, colors.ink);
  context.fillStyle = colors.panel;
  context.font = `650 18px ${font}`;
  context.textAlign = 'center';
  context.fillText(periodLabel, 136, 175);
  context.textAlign = 'left';
  context.fillStyle = colors.muted;
  context.font = `500 18px ${font}`;
  context.fillText(`${reportDate(report.bounds.currentStart, !report.bounds.isCurrent)} - ${reportDate(new Date(report.bounds.currentEnd.getTime() - 1), !report.bounds.isCurrent)}`, 224, 176);

  context.fillStyle = colors.ink;
  context.font = `700 49px ${font}`;
  context.fillText(`${periodLabel}工作节奏`, 72, 294);
  context.fillStyle = colors.green;
  context.font = `760 108px ${font}`;
  context.fillText(formatTokens(report.current.total), 68, 430);
  const totalDelta = reportDelta(report.current.total, report.previous.total);
  context.fillStyle = colors.muted;
  context.font = `500 21px ${font}`;
  context.fillText(`${totalDelta.text}  ·  ${report.current.turns.toLocaleString('zh-CN')} 回合  ·  ${report.current.calls.toLocaleString('zh-CN')} 次模型调用`, 72, 478);

  const currentMetricValues = [
    ['任务', report.current.tasks.toLocaleString('zh-CN'), `${report.current.projects} 个项目`, colors.blue],
    ['缓存率', `${(report.current.cacheRate * 100).toFixed(1)}%`, `${formatTokens(report.current.cached)} cached`, colors.green],
    ['预计成本', report.current.coverage ? formatUsd(report.current.cost) : '暂无价格', coverageLabel(report.current.coverage), colors.coral],
    ['周期末预测', report.current.coverage ? formatUsd(report.forecast?.cost) : '暂无价格', '按当前节奏', colors.violet]
  ];
  const historyMetricValues = [
    ['任务', report.current.tasks.toLocaleString('zh-CN'), `${report.current.projects} 个项目`, colors.blue],
    ['缓存率', `${(report.current.cacheRate * 100).toFixed(1)}%`, `${formatTokens(report.current.cached)} cached`, colors.green],
    ['预计成本', report.current.coverage ? formatUsd(report.current.cost) : '暂无价格', coverageLabel(report.current.coverage), colors.coral],
    ['模型调用', report.current.calls.toLocaleString('zh-CN'), '完整周期', colors.violet]
  ];
  const metricValues = report.bounds.isCurrent ? currentMetricValues : historyMetricValues;
  metricValues.forEach((item, index) => {
    const x = 72 + index * 264;
    posterRoundedRect(context, x, 548, 240, 154, 12, colors.panel);
    context.fillStyle = item[3];
    context.fillRect(x + 20, 570, 31, 5);
    context.fillStyle = colors.muted;
    context.font = `400 15px ${font}`;
    context.fillText(item[0], x + 20, 611);
    context.fillStyle = colors.ink;
    context.font = `700 30px ${font}`;
    context.fillText(posterEllipsis(context, item[1], 195), x + 20, 653);
    context.fillStyle = colors.muted;
    context.font = `400 14px ${font}`;
    context.fillText(item[2], x + 20, 681);
  });

  context.fillStyle = colors.ink;
  context.font = `700 25px ${font}`;
  context.fillText(`${periodLabel}每日 Token`, 72, 790);
  const chart = { x: 82, y: 838, w: 1036, h: 300 };
  const max = Math.max(1, ...report.days.map(day => day.total));
  const slot = chart.w / Math.max(1, report.days.length);
  const labelStep = Math.max(1, Math.ceil(report.days.length / 10));
  report.days.forEach((day, index) => {
    const barWidth = Math.max(5, Math.min(46, slot * 0.62));
    const height = chart.h * day.total / max;
    const x = chart.x + index * slot + (slot - barWidth) / 2;
    if (height > 0) posterRoundedRect(context, x, chart.y + chart.h - height, barWidth, Math.max(3, height), 4, colors.blue);
    if ((index % labelStep === 0 && index < report.days.length - 2) || index === report.days.length - 1) {
      context.fillStyle = colors.muted;
      context.font = `400 13px ${font}`;
      context.textAlign = 'center';
      context.fillText(`${day.date.getMonth() + 1}/${day.date.getDate()}`, x + barWidth / 2, chart.y + chart.h + 28);
    }
  });
  context.textAlign = 'left';

  context.fillStyle = colors.ink;
  context.font = `700 24px ${font}`;
  context.fillText('本期重点', 72, 1242);
  const leaders = [
    ['主要账号', report.accounts[0]?.source?.name || '暂无数据', report.accounts[0] ? formatTokens(report.accounts[0].aggregate.total) : '0'],
    ['主要模型', report.models[0]?.label || '暂无数据', report.models[0] ? formatTokens(report.models[0].total) : '0'],
    ['主要任务', report.tasks[0]?.label || '暂无数据', report.tasks[0] ? formatTokens(report.tasks[0].total) : '0']
  ];
  leaders.forEach((item, index) => {
    const x = 72 + index * 352;
    posterRoundedRect(context, x, 1280, 320, 150, 12, colors.panel);
    context.fillStyle = colors.muted;
    context.font = `400 15px ${font}`;
    context.fillText(item[0], x + 20, 1314);
    context.fillStyle = colors.ink;
    context.font = index === 2 ? `650 21px ${mono}` : `650 23px ${font}`;
    context.fillText(posterEllipsis(context, item[1], 264), x + 20, 1358);
    context.fillStyle = colors.muted;
    context.font = `400 14px ${font}`;
    context.fillText(item[2], x + 20, 1391);
  });

  context.fillStyle = colors.muted;
  context.font = `400 14px ${font}`;
  context.fillText('数据来自本地 Codex 日志 · 按标准 API 价格估算，仅计已定价用量', 72, 1546);
  context.textAlign = 'right';
  context.fillText(`${periodLabel.toLowerCase()} · Dual Codex`, 1128, 1546);
  context.textAlign = 'left';
  return canvas;
}
