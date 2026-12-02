(() => {
  'use strict';
  const pole = count => `${count}Pole`;
  // Match a motor pole abbreviation only in a generated power specification.
  const generated = text => typeof text === 'string'
    ? text.split('\n').map(line => {
      const modelStart = line.search(/\bModel[ \t]*:/i);
      const specification = modelStart < 0 ? line : line.slice(0,modelStart);
      const formatted = specification.replace(/(\b\d+(?:\.\d+)?[ \t]*(?:HP|kW)[ \t]+)([2468])[ \t]*P\b(?![-/])/gi,
        (_, power, count) => power + pole(count));
      return formatted + (modelStart < 0 ? '' : line.slice(modelStart));
    }).join('\n')
    : text;
  window.KeySuiteQuotationDescription = {pole,generated};
})();
