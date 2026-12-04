import UpdateCollectionDTO from '@binaryfrost/snowcms-client/dto/collection/UpdateCollectionDTO';
import UpdateCollectionResponseDTO from '@binaryfrost/snowcms-client/dto/collection/UpdateCollectionResponseDTO';
import { useContext, useEffect, useRef, useState } from 'react';
import { LoadingOverlay, Stack, Title } from '@mantine/core';
import { useListState } from '@mantine/hooks';
import { useActionData, useParams, type ActionFunctionArgs } from 'react-router-dom';
import CollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionDTO';
import type CollectionInputDTO from '@binaryfrost/snowcms-client/dto/collection/input/CollectionInputDTO';
import CollectionInputListDTO from '@binaryfrost/snowcms-client/dto/collection/input/CollectionInputListDTO';
import Page from '../../components/Page';
import CollectionForm, { prepareData } from '../../components/forms/CollectionForm';
import { type HttpResponse, putDTO } from '../../util/api';
import { formDataToObject, handleFormResponseNotification } from '../../util/form';
import { CollectionsContext } from '../../context/CollectionsContext';
import DataGetter from '../../components/DataGetter';
import FormSkeleton from '../../components/FormSkeleton';
import useRefresh from '../../util/refresh';
import CollectionInputsForm from '../../components/forms/CollectionInputsForm';
import LazyLoadedCollectionSetup from '../../components/forms/LazyLoadedCollectionSetup';

interface EditCollectionPageProps {
  collection: CollectionDTO
  collectionInputs: CollectionInputDTO[]
}

function EditCollectionPage({ collection, collectionInputs }:
  EditCollectionPageProps) {
  const [inputs, inputsHandlers] = useListState<CollectionInputDTO>(collectionInputs);

  return (
    <Stack>
      <CollectionForm collection={collection} collectionInputs={collectionInputs} />

      <LazyLoadedCollectionSetup>
        <CollectionInputsForm collection={collection} inputs={inputs}
          inputsHandlers={inputsHandlers} />
      </LazyLoadedCollectionSetup>
    </Stack>
  );
}

export function Component() {
  const { websiteId, collectionId } = useParams();
  const refresh = useRefresh();
  const actionData = useActionData() as HttpResponse;
  const collectionContext = useContext(CollectionsContext);

  useEffect(() => {
    if (actionData) {
      handleFormResponseNotification(actionData);

      if (actionData.status === 200) {
        collectionContext.refresh(websiteId);
        refresh();
      }
    }
  }, [actionData]);

  return (
    <Page title="Edit Collection">
      <Title>Edit Collection</Title>
      <DataGetter.Multiple<[CollectionDTO, CollectionInputListDTO]> sources={[
        {
          url: `/api/websites/${websiteId}/collections/${collectionId}`,
          dto: CollectionDTO
        },
        {
          url: `/api/websites/${websiteId}/collections/${collectionId}/inputs`,
          dto: CollectionInputListDTO
        }
      ]}
        key={collectionId} skeletonComponent={<FormSkeleton inputs={1} />}>
        {({ data: [collection, inputs] }) => (
          <EditCollectionPage collection={collection} collectionInputs={inputs.inputs} />
        )}
      </DataGetter.Multiple>
    </Page>
  );
}

export async function action(args: ActionFunctionArgs) {
  const data = prepareData(await formDataToObject(args.request));

  return putDTO(
    `/api/websites/${args.params.websiteId}/collections/${args.params.collectionId}`,
    UpdateCollectionResponseDTO,
    () => new UpdateCollectionDTO(
      data.name,
      data.callHook,
      data.title,
      data.slug || null,
      data.backdatingEnabled
    )
  );
}
