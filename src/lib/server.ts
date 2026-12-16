import handleAccessControl from '../server/handleAccessControl';

export { WebsiteHookCallReasons, WebsiteHookCallTargets } from '../server/plugins/hooks';
export { defineHookPlugin, defineHookPluginConfig, defineRoutePlugin,
  defineRoutePluginConfig } from '../config';
export { asyncRouteFix } from '../server/util';
export { handleAccessControl };
export { db } from '../server/database/db';
export { redis } from '../server/database/redis';
export * as dbUtil from '../server/database/util';
export { getConfig } from '../server/config/config';

export { default as Model } from '../server/modules/Model';
export { default as Service } from '../server/modules/Service';
export { default as Controller } from '../server/modules/Controller';
export { default as Repository } from '../server/modules/Repository';
export { default as Middleware } from '../server/modules/Middleware';
export { getContainer } from '../server/modules/container';
export type { Container, Services } from '../server/modules/container';

export { route } from '../server/modules/router/routeFactory';
export type { RouteOpts, RouteAuthorizeOpts } from '../server/modules/router/routeFactory';
export { default as Route, type HttpMethod } from '../server/modules/router/Route';
export { default as Router } from '../server/modules/router/Router';
