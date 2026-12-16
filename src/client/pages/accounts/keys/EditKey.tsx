import CreateUpdateApiKeyDTO from '@binaryfrost/snowcms-client/dto/user/api-key/CreateUpdateApiKeyDTO';
import UpdateApiKeyResponseDTO from '@binaryfrost/snowcms-client/dto/user/api-key/UpdateApiKeyResponseDTO';
import { ActionFunctionArgs, useParams } from 'react-router-dom';
import { Title } from '@mantine/core';
import ApiKeyDTO from '@binaryfrost/snowcms-client/dto/user/api-key/ApiKeyDTO';
import Page from '../../../components/Page';
import DataGetter from '../../../components/DataGetter';
import FormSkeleton from '../../../components/FormSkeleton';
import ApiKeyForm, { prepareRequest } from '../../../components/forms/ApiKeyForm';
import { putDTO } from '../../../util/api';

export function Component() {
  const { accountId, keyId } = useParams();

  return (
    <Page title="Edit API Key">
      <Title>Edit API Key</Title>

      <DataGetter<ApiKeyDTO> dto={ApiKeyDTO} url={`/api/accounts/${accountId}/keys/${keyId}`}
        skeletonComponent={<FormSkeleton inputs={2} />}>
        {({ data: key }) => (
          <ApiKeyForm apiKey={key} />
        )}
      </DataGetter>
    </Page>
  );
}

export async function action(args: ActionFunctionArgs) {
  const { accountId, keyId } = args.params;
  const data = await prepareRequest(args);

  return putDTO(
    `/api/accounts/${accountId}/keys/${keyId}`,
    UpdateApiKeyResponseDTO,
    () => new CreateUpdateApiKeyDTO(data.name, data.role, data.active, data.websites)
  );
}
