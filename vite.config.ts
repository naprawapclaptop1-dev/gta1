import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'xrblocks-runtime',
              priority: 20,
              test: /node_modules\/xrblocks\/build\/(xrblocks\.js|internal\/(ModelLoader|Simulator|SimulatorElements|SimulatorLightingEvents|WebGLDirectCompositor|DayNightCycle|HandPoses|ThreeDisposal|ReticleConstants|PanelMaterialFactory|UITextInput|EditableText)\.js)/,
            },
          ],
        },
      },
    },
  },
});
