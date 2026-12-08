import type { Request, Response } from 'express';
import { defineRoutePlugin } from '../../../../src/config';
import { ExpressError } from '../../../../src/lib';
import { Controller, db, route } from '../../../../src/lib/server';

class TestController extends Controller {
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
    const users = await db()<{ id: string }>('users')
      .select('id');

    res.json({
      message: 'You can also access the database in routes',
      users
    });
  }
}

const controller = new TestController();

export default defineRoutePlugin({
  name: 'test-plugin',
  plugin: ({ logger }) => (router) => {
    logger.log('Registering routes');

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
