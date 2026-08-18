module.exports = function (api) {
  api.cache(true);

  return {
    presets: ["babel-preset-expo"],
    plugins: [
      [
        "module-resolver",
        {
          root: ["./"],
          alias: {
            "@app": "./src/application",
            "@config": "./src/config",
            "@features": "./src/features",
            "@services": "./src/services",
            "@shared": "./src/shared"
          }
        }
      ]
    ]
  };
};
