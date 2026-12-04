import { type ReactNode } from 'react';
import WebsiteDTO from '@binaryfrost/snowcms-client/dto/website/WebsiteDTO';
import { WebsiteContext } from './WebsiteContext';
import CommonWebsiteDataProvider from './CommonWebsiteDataProvider';

interface Props {
  children: ReactNode
}

export default function WebsiteProvider({ children }: Props) {
  return (
    <CommonWebsiteDataProvider<WebsiteDTO> defaultData={null} dto={WebsiteDTO} url="/api/websites/{websiteId}"
      context={WebsiteContext}>
      {children}
    </CommonWebsiteDataProvider>
  );
}
