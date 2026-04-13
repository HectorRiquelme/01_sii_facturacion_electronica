/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        sii: {
          azul: '#0b3d91',
          rojo: '#d32f2f'
        }
      }
    }
  },
  plugins: []
};
