import { createContext } from 'react';
import type CollectionListDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionListDTO';
import { CommonWebsiteDataContext } from './CommonWebsiteDataProvider';

type CollectionsContextType = CommonWebsiteDataContext<CollectionListDTO>;
export const CollectionsContext = createContext<CollectionsContextType>(null);
