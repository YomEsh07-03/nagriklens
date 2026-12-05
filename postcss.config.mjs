const config = {
  plugins: {
    tailwindcss: {
      content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
      theme: {
        extend: {},
      },
      plugins: [],
    },
  },
};

export default config;
