import { type ReactNode } from 'react';
import CollectionListDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionListDTO';
import { CollectionsContext } from './CollectionsContext';
import CommonWebsiteDataProvider from './CommonWebsiteDataProvider';

interface Props {
  children: ReactNode
}

export default function CollectionsProvider({ children }: Props) {
  return (
    <CommonWebsiteDataProvider<CollectionListDTO> defaultData={null}
      dto={CollectionListDTO} url="/api/websites/{websiteId}/collections"
      context={CollectionsContext} paginate>
      {children}
    </CommonWebsiteDataProvider>
  );
}
