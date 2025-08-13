// In your PostCSS config or build script
// const postcss = require('postcss');
// const postcssOklch = require('postcss-oklab-function');

// postcss([
//   postcssOklch({preserve: false}) // Converts oklch to rgb
// ]).process(css);

const config = {
  plugins: ["@tailwindcss/postcss"],
};

export default config;
