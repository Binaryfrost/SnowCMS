import { Link, useParams } from 'react-router-dom';
import { Alert } from '@mantine/core';
import CollectionEntryDraftWithDataDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/CollectionEntryDraftWithDataDTO';
import CollectionEntryWithDataDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CollectionEntryWithDataDTO';
import CollectionEntryDraftListDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/CollectionEntryDraftListDTO';
import CollectionInputListDTO from '@binaryfrost/snowcms-client/dto/collection/input/CollectionInputListDTO';
import CollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionDTO';
import FormSkeleton from '../FormSkeleton';
import DataGetter from '../DataGetter';
import CollectionEntryEditorForm from './CollectionEntryEditorForm';
import { formatDate } from '../../util/data';

interface Props {
  entryId?: string
  draftId?: string
}

export default function CollectionEntryForm({ entryId, draftId }: Props) {
  const { websiteId, collectionId } = useParams();

  return (
    <DataGetter.Multiple<[
      CollectionDTO,
      CollectionInputListDTO,
      CollectionEntryWithDataDTO | CollectionEntryDraftWithDataDTO,
      CollectionEntryDraftListDTO
    ]>
      skeletonComponent={<FormSkeleton />}
      sources={[
        {
          url: `/api/websites/${websiteId}/collections/${collectionId}`,
          dto: CollectionDTO
        },
        {
          url: `/api/websites/${websiteId}/collections/${collectionId}/inputs`,
          dto: CollectionInputListDTO
        },
        draftId || entryId ? {
          url: `/api/websites/${websiteId}/collections/${collectionId}/` +
            `${draftId ? 'drafts' : 'entries'}/${draftId || entryId}`,
          dto: draftId ? CollectionEntryDraftWithDataDTO : CollectionEntryWithDataDTO
        } : null,
        !draftId && entryId ? {
          url: `/api/websites/${websiteId}/collections/${collectionId}/drafts?entry=${entryId}`,
          dto: CollectionEntryDraftListDTO
        } : null
      ]}>
      {({ data: [collection, inputs, data, drafts] }) => {
        const draftEntryId = draftId ? (data as CollectionEntryDraftWithDataDTO).entryId : null;

        return (
          <>
            {drafts && drafts.drafts.length !== 0 && (
              <Alert mb="sm">
                A draft for this Collection Entry was created
                at {formatDate(new Date(drafts.drafts[0].createdAt * 1000))}.
                Would you like to <Link
                  to={`/websites/${websiteId}/collections/${collectionId}/drafts/${drafts.drafts[0].id}`}>
                  edit that one instead
                </Link>?
              </Alert>
            )}
            <CollectionEntryEditorForm entryId={draftEntryId || entryId} draftId={draftId}
              inputs={inputs.inputs} data={data?.data}
              backdatingEnabled={collection.backdatingEnabled} />
          </>
        );
      }}
    </DataGetter.Multiple>
  );
}
