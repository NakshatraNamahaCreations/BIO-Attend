// pm2 start ecosystem.config.js
module.exports = {
  apps: [
    {
      name: 'bio-attend',
      script: 'src/server.js',
      cwd: __dirname,
      instances: 1,
      max_memory_restart: '200M',
      env: { NODE_ENV: 'production' },
    },
  ],
};
