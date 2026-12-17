/** Expo config. PHONE_BASE_URL is set only when exporting the phone onto the desk. */
module.exports = ({ config }) => {
  const base = process.env.PHONE_BASE_URL?.trim();
  return {
    ...config,
    experiments: {
      ...config.experiments,
      ...(base ? { baseUrl: base } : {}),
    },
  };
};
