/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        udyora: {
          primary: '#315C49',
          secondary: '#789783',
          soft: '#E8EFE9',
          bg: '#F7F8F5',
          white: '#FFFFFF',
          text: '#24332B',
          border: '#DCE4DD'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif']
      }
    }
  },
  plugins: []
};
