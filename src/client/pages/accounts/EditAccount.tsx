import UpdateUserDTO from '@binaryfrost/snowcms-client/dto/user/UpdateUserDTO';
import UpdateUserResponseDTO from '@binaryfrost/snowcms-client/dto/user/UpdateUserResponseDTO';
import ApiKeyListDTO from '@binaryfrost/snowcms-client/dto/user/api-key/ApiKeyListDTO';
import { useEffect, useState } from 'react';
import { type ActionFunctionArgs, useActionData, useParams, useLocation } from 'react-router-dom';
import { Stack, Tabs, Text, Title, rem } from '@mantine/core';
import { IconPlus, IconUser, IconUserCode } from '@tabler/icons-react';
import UserDTO from '@binaryfrost/snowcms-client/dto/user/UserDTO';
import Page from '../../components/Page';
import DataGetter from '../../components/DataGetter';
import FormSkeleton from '../../components/FormSkeleton';
import AccountForm, { prepareRequest } from '../../components/forms/AccountForm';
import { type HttpResponse, putDTO } from '../../util/api';
import { handleFormResponseNotification } from '../../util/form';
import HeaderWithAddButton from '../../components/HeaderWithAddButton';
import ListEntry from '../../components/ListEntry';
import useRefresh from '../../util/refresh';
import Pagination from '../../components/Pagination';

export function Component() {
  const { accountId } = useParams();
  const refresh = useRefresh();
  const location = useLocation();
  const [tab, setTab] = useState(location.hash.substring(1) || 'account');
  const actionData = useActionData() as HttpResponse;

  useEffect(() => {
    setTab(location.hash.substring(1) || 'account');
  }, [location]);

  useEffect(() => {
    if (actionData) {
      handleFormResponseNotification(actionData);
    }
  }, [actionData]);

  const iconStyle = { width: rem(20), height: rem(20) };

  return (
    <Page title="Account Settings">
      <Title>Account Settings</Title>

      <Tabs key={accountId} value={tab} onChange={(v) => {
        setTab(v);
        window.location.hash = v;
      }} keepMounted={false}>
        <Tabs.List mb="xs" grow>
          <Tabs.Tab value="account" leftSection={<IconUser style={iconStyle} />}>
            Account
          </Tabs.Tab>
          <Tabs.Tab value="keys" leftSection={<IconUserCode style={iconStyle} />}>
            API Keys
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="account">
          <Title order={2}>Edit Account</Title>

          <DataGetter<UserDTO> dto={UserDTO} url={`/api/accounts/${accountId}`}
            skeletonComponent={<FormSkeleton />}>
            {({ data: user }) => (
              <AccountForm user={user} />
            )}
          </DataGetter>
        </Tabs.Panel>

        <Tabs.Panel value="keys">
          <HeaderWithAddButton titleProps={{
            order: 2,
            children: 'API Keys'
          }} actionIconProps={{
            children: <IconPlus />,
          }} tooltipLabel="Create API Key"
            link={`/accounts/${accountId}/settings/keys/create`} />

          <Text mb="sm">
            API keys are used to programmatically access the SnowCMS API.
            Only the key IDs are shown below, the full API key is only shown
            once after creating the API key.
          </Text>

          <DataGetter<ApiKeyListDTO> dto={ApiKeyListDTO} url={`/api/accounts/${accountId}/keys`}
            paginate skeletonProps={{ h: 85 }} skeletonNum={3}>
            {({ data: keys, setPage }) => (
              keys._metadata.page === 1 && keys.apiKeys.length === 0 ? (
                <Text>No API keys exist yet</Text>
              ) : (
                <Stack>
                  {keys.apiKeys.map((k) => (
                    <ListEntry key={k.id} type="API Key"
                      name={k.name} id={k.id}
                      additional={`Role: ${k.role}`} buttons={{
                        delete: {
                          keepTypeCase: true,
                          modal: {
                            refresh,
                            url: `/api/accounts/${accountId}/keys/${k.id}`
                          },
                          role: 'USER'
                        },
                        settings: {
                          role: 'USER',
                          url: `/accounts/${accountId}/settings/keys/${k.id}/settings`
                        }
                      }} />
                  ))}

                  <Pagination page={keys._metadata.page} pages={keys._metadata.pages}
                    setPage={setPage} />
                </Stack>
              )
            )}
          </DataGetter>
        </Tabs.Panel>
      </Tabs>
    </Page>
  );
}

export async function action(args: ActionFunctionArgs) {
  const data = await prepareRequest(args);

  return putDTO(
    `/api/accounts/${args.params.accountId}`,
    UpdateUserResponseDTO,
    () => new UpdateUserDTO(
      data.email, data.role, data.password, data.active, data.websites
    )
  );
}
