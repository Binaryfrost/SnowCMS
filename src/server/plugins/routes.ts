import Router from '../modules/router/Router';
import { PluginConfig } from '../../config';
import { loadPlugins } from '../../common/plugins/plugins';

export type Route = (router: Router) => void;

const router = new Router();

export default function loadRoutes(config: PluginConfig<Route>) {
  loadPlugins(config, 'routes', (registerRoutes) => {
    registerRoutes(router);
  });
}

export { router };
