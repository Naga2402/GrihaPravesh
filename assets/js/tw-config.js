/* Tailwind (Play CDN) settings shared by the studio pages. Preflight is off so it
   layers on top of studio.css without resetting it. */
tailwind.config = {
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        gold: { 50: '#fffaf0', 100: '#fdeec4', 200: '#fbdc85', 300: '#ffcf4a', 400: '#f7b71d', 500: '#a86f00', 600: '#7a0c1c', 700: '#4a0712' },
        maroon: { 400: '#931225', 500: '#7a0c1c', 700: '#4a0712', 900: '#0b1238' },
        cream: { 50: '#fffdf6', 100: '#fffaf0', 200: '#fdeec4' },
        ink: { DEFAULT: '#4a0712', soft: '#7b4a45' },
      },
      fontFamily: { serif: ['"Anek Telugu"', 'sans-serif'], te: ['"Anek Telugu"', 'sans-serif'] },
      boxShadow: {
        gold: '0 0 0 1px rgba(122,12,28,.2)',
        lift: '0 18px 40px -16px rgba(6,10,40,.45)',
      },
      transitionTimingFunction: { spring: 'cubic-bezier(.34,1.56,.64,1)', out: 'cubic-bezier(.16,1,.3,1)' },
    },
  },
};
