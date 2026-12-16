import CreateUpdateApiKeyDTO from '@binaryfrost/snowcms-client/dto/user/api-key/CreateUpdateApiKeyDTO';
import CreateApiKeyResponseDTO from '@binaryfrost/snowcms-client/dto/user/api-key/CreateApiKeyResponseDTO';
import { type ActionFunctionArgs } from 'react-router-dom';
import { Title } from '@mantine/core';
import Page from '../../../components/Page';
import ApiKeyForm, { prepareRequest } from '../../../components/forms/ApiKeyForm';
import { postDTO } from '../../../util/api';

export function Component() {
  return (
    <Page title="Create API Key">
      <Title>Create API Key</Title>
      <ApiKeyForm />
    </Page>
  );
}

export async function action(args: ActionFunctionArgs) {
  const data = await prepareRequest(args);

  return postDTO(
    `/api/accounts/${args.params.accountId}/keys`,
    CreateApiKeyResponseDTO,
    () => new CreateUpdateApiKeyDTO(data.name, data.role, data.active, data.websites)
  );
}
