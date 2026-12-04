// Dev server config: serves class_stats.html at /class-stats (file names cannot contain hyphens).
const classStatsRoute = {
  name: 'class-stats-route',
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      request.url = request.url.replace(/^\/class-stats\/?(?=\?|$)/, '/class_stats.html');
      next();
    });
  },
};

export default {
  plugins: [classStatsRoute],
};
