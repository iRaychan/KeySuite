/* 004 - KV 261209 - V1.7.xlsx, KV Data!E4:E30 and FQ4:F30. */
const recommendedTankLitres = Object.freeze({
  'KV 1':24,'KV 2':24,'KV 3':24,'KV 4':24,'KV 5':24,'KV 8':24,'KV 10':24,
  'KV 12':24,'KV 15':24,'KV 16':24,'KV 20':24,'KV 28':35,'KV 32':35,
  'KV 45':100,'KV 64':100,'KV 90':100,'KV 100':100,'KV 130':100,
  'KV 150':200,'KV 180':200,'KV 230':200,'KV 280':200,
  'KV 300':300,'KV 350':300,'KV 400':300,'KV 450':300,'KV 600':300
});
window.KeySuiteKVData = Object.freeze({...window.KeySuiteKVData, recommendedTankLitres});
