import next from "eslint-config-next/core-web-vitals";

const config = [
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts"] },
  ...next,
  {
    // localStorage and sessionStorage can only be read after hydration, i.e. in an effect.
    rules: { "react-hooks/set-state-in-effect": "off" },
  },
];

export default config;
