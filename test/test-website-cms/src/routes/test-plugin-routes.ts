import type { Request, Response } from 'express';
import { defineRoutePlugin } from '../../../../src/config';
import { ExpressError } from '../../../../src/lib';
import { Controller, db, getContainer, route, Service } from '../../../../src/lib/server';
import UserService from 'src/server/modules/user/UserService';
import { PaginatedQueryOpts } from '@binaryfrost/snowcms-client/PaginatedQueryClient';

class TestService extends Service {
  private userService: UserService;

  constructor(userService: UserService) {
    super();
    this.userService = userService;
  }

  getUsers(opts?: PaginatedQueryOpts) {
    return this.userService.getAllUsers(opts);
  }
}

class TestController extends Controller {
  private testService: TestService;

  constructor(testService: TestService) {
    super();
    this.testService = testService;
  }

  customRoute(req: Request, res: Response) {
    console.log(req.user);

    res.json({
      message: 'Only users with the USER role and higher can access this route'
    });
  }

  public(req: Request, res: Response) {
    res.json({
      message: 'Everyone, including unauthenticated users can access this route'
    });
  }

  async asyncRoute(req: Request, res: Response) {
    if (req.query.error) {
      throw new ExpressError('Error');
    }

    res.json({
      message: 'This public async route can throw an error'
    });
  }

  async users(req: Request, res: Response) {
    const opts = this.getPaginationOpts(req);
    const dto = await this.testService.getUsers(opts);

    res.json({
      message: 'You can also access the database in routes',
      users: dto.toJSON()
    });
  }
}

export default defineRoutePlugin({
  name: 'test-plugin',
  plugin: ({ logger }) => (router) => {
    logger.log('Registering routes');

    const { services } = getContainer();
    const service = new TestService(services.user);
    const controller = new TestController(service);

    router.registerRoute(route('GET', '/custom-route', controller, 'customRoute', {
      authorize: {
        role: 'USER'
      }
    }));

    router.registerRoute(route('GET', '/public', controller, 'public', {
      authenticate: false
    }));

    router.registerRoute(route('GET', '/async', controller, 'asyncRoute', {
      authenticate: false
    }));

    router.registerRoute(route('GET', '/users', controller, 'users', {
      authenticate: false
    }));
  }
});
