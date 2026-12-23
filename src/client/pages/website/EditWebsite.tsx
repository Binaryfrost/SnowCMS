import CreateUpdateWebsiteDTO from '@binaryfrost/snowcms-client/dto/website/CreateUpdateWebsiteDTO';
import UpdateWebsiteResponseDTO from '@binaryfrost/snowcms-client/dto/website/UpdateWebsiteResponseDTO';
import { Title } from '@mantine/core';
import { useActionData, useNavigate, useParams, type ActionFunctionArgs } from 'react-router-dom';
import { useEffect } from 'react';
import WebsiteDTO from '@binaryfrost/snowcms-client/dto/website/WebsiteDTO';
import Page from '../../components/Page';
import WebsiteForm, { prepareRequest } from '../../components/forms/WebsiteForm';
import { type HttpResponse, putDTO } from '../../util/api';
import { handleFormResponseNotification } from '../../util/form';
import DataGetter from '../../components/DataGetter';
import FormSkeleton from '../../components/FormSkeleton';

export function Component() {
  const { websiteId } = useParams();
  const navigate = useNavigate();
  const actionData = useActionData() as HttpResponse;

  useEffect(() => {
    if (actionData) {
      handleFormResponseNotification(actionData);

      if (actionData.status === 200) {
        navigate('/websites');
      }
    }
  }, [actionData]);

  return (
    <Page title="Edit Website">
      <Title>Edit Website</Title>
      <DataGetter<WebsiteDTO> dto={WebsiteDTO} url={`/api/websites/${websiteId}`}
        skeletonComponent={<FormSkeleton inputs={2} />}>
        {({ data: website }) => (
          <WebsiteForm website={website} />
        )}
      </DataGetter>
    </Page>
  );
}

export async function action(args: ActionFunctionArgs) {
  const data = await prepareRequest(args);

  return putDTO(
    `/api/websites/${args.params.websiteId}`,
    UpdateWebsiteResponseDTO,
    () => new CreateUpdateWebsiteDTO(data.name, data.hook)
  );
}
