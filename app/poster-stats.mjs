function resolvePriceModel(model, usageData) {
  const pricing = usageData?.pricing || {};
  if (pricing.models?.[model]) return model;
  if (pricing.aliases?.[model] && pricing.models?.[pricing.aliases[model]]) return pricing.aliases[model];
  return Object.keys(pricing.models || {}).find(key => model.startsWith(key)) || '';
}

function estimateUsageEvent(event, usageData, settings) {
  const pricing = usageData?.pricing || {};
  const modelId = resolvePriceModel(event.model, usageData);
  const rates = pricing.models?.[modelId];
  const mode = pricing.modes?.[settings.costMode] || pricing.modes?.standard || { multiplier: 1 };
  if (!rates || (mode.modelPrefixes && !mode.modelPrefixes.some(prefix => modelId.startsWith(prefix)))) {
    return { priced: false, total: 0, parts: { input: 0, cached: 0, cacheWrite: 0, output: 0 } };
  }
  const input = Math.max(0, Number(event.input || 0));
  const cached = Math.min(input, Math.max(0, Number(event.cachedInput || 0)));
  const cacheWrite = Math.min(input - cached, Math.max(0, Number(event.cacheWriteInput || 0)));
  const regular = Math.max(0, input - cached - cacheWrite);
  const output = Math.max(0, Number(event.output || 0));
  const long = pricing.longContext && input > Number(pricing.longContext.thresholdInputTokens || Infinity)
    && (pricing.longContext.modelPrefixes || []).some(prefix => modelId.startsWith(prefix));
  const inputMultiplier = long ? Number(pricing.longContext.inputMultiplier || 1) : 1;
  const outputMultiplier = long ? Number(pricing.longContext.outputMultiplier || 1) : 1;
  const multiplier = Number(mode.multiplier || 1) * settings.relayMultiplier;
  const unit = Number(pricing.unitTokens || 1_000_000);
  const parts = {
    input: regular / unit * Number(rates.input || 0) * inputMultiplier * multiplier,
    cacheWrite: cacheWrite / unit * Number(rates.cacheWriteInput ?? rates.input ?? 0) * inputMultiplier * multiplier,
    cached: cached / unit * Number(rates.cachedInput ?? rates.input ?? 0) * inputMultiplier * multiplier,
    output: output / unit * Number(rates.output || 0) * outputMultiplier * multiplier
  };
  return { priced: true, total: parts.input + parts.cached + parts.cacheWrite + parts.output, parts };
}

function posterGroups(events, key, labelKey = key) {
  const groups = new Map();
  events.forEach(event => {
    const id = String(event[key] || 'unknown');
    const group = groups.get(id) || { id, label: String(event[labelKey] || id), total: 0 };
    group.total += Number(event.total || 0);
    groups.set(id, group);
  });
  return [...groups.values()].sort((a, b) => b.total - a.total);
}

function posterTimeline(events,range) {
  const raw = new Map();
  events.forEach(event => {
    const time = new Date(event.timestamp);
    const bucketTime = range === 'today'
      ? new Date(time.getFullYear(), time.getMonth(), time.getDate(), time.getHours())
      : new Date(time.getFullYear(), time.getMonth(), time.getDate());
    const key = bucketTime.valueOf();
    const bucket = raw.get(key) || {
      key,
      label: range === 'today'
        ? `${String(time.getHours()).padStart(2, '0')}:00`
        : `${String(time.getMonth() + 1).padStart(2, '0')}/${String(time.getDate()).padStart(2, '0')}`,
      cached: 0,
      uncached: 0,
      output: 0
    };
    const input = Math.max(0, Number(event.input || 0));
    const cached = Math.min(input, Math.max(0, Number(event.cachedInput || 0)));
    bucket.cached += cached;
    bucket.uncached += Math.max(0, input - cached);
    bucket.output += Math.max(0, Number(event.output || 0));
    raw.set(key, bucket);
  });
  const values = [...raw.values()].sort((a, b) => a.key - b.key);
  if (values.length <= 16) return values;
  const size = Math.ceil(values.length / 16);
  const compressed = [];
  for (let index = 0; index < values.length; index += size) {
    const chunk = values.slice(index, index + size);
    compressed.push({
      key: chunk[0].key,
      label: chunk.length > 1 ? `${chunk[0].label}–${chunk.at(-1).label}` : chunk[0].label,
      cached: chunk.reduce((sum, bucket) => sum + bucket.cached, 0),
      uncached: chunk.reduce((sum, bucket) => sum + bucket.uncached, 0),
      output: chunk.reduce((sum, bucket) => sum + bucket.output, 0)
    });
  }
  return compressed;
}


export {posterGroups,posterTimeline,estimateUsageEvent}