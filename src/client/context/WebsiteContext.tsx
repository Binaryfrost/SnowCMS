import { createContext } from 'react';
import type WebsiteDTO from '@binaryfrost/snowcms-client/dto/website/WebsiteDTO';
import { type CommonWebsiteDataContext } from './CommonWebsiteDataProvider';

export const WebsiteContext = createContext<CommonWebsiteDataContext<WebsiteDTO>>(null);
