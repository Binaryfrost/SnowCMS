import { useContext, useState } from 'react';
import { Box, LoadingOverlay, Modal, Paper, Stack, Text } from '@mantine/core';
import { UseListStateHandlers } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconPlus } from '@tabler/icons-react';
import { DragDropContext, Draggable, DropResult, Droppable } from '@hello-pangea/dnd';
import type CollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionDTO';
import type CollectionInputDTO from '@binaryfrost/snowcms-client/dto/collection/input/CollectionInputDTO';
import CreateUpdateCollectionInputDTO from '@binaryfrost/snowcms-client/dto/collection/input/CreateUpdateCollectionInputDTO';
import CreateCollectionInputResponseDTO from '@binaryfrost/snowcms-client/dto/collection/input/CreateCollectionInputResponseDTO';
import UpdateCollectionInputResponseDTO from '@binaryfrost/snowcms-client/dto/collection/input/UpdateCollectionInputResponseDTO';
import ReorderCollectionInputDTO from '@binaryfrost/snowcms-client/dto/collection/input/ReorderCollectionInputDTO';
import ReorderCollectionInputResponseDTO from '@binaryfrost/snowcms-client/dto/collection/input/ReorderCollectionInputResponseDTO';
import HeaderWithAddButton from '../HeaderWithAddButton';
import { ADD_INPUT_MODAL_ID, showAddInputModal } from '../../util/modals';
import { WebsiteContext } from '../../context/WebsiteContext';
import { CollectionInputListItem, isTemporaryInput } from '../CollectionInputListItem';
import { randomHex } from '../../../common/util';
import { getById } from '../../util/data';
import CollectionInputSettingsForm from './CollectionInputSettingsForm';
import { patchDTO, postDTO, putDTO } from '../../util/api';
import { handleFormResponseNotification } from '../../util/form';

interface Props {
  collection: CollectionDTO
  inputs: CollectionInputDTO[]
  inputsHandlers: UseListStateHandlers<CollectionInputDTO>
}

export default function CollectionInputsForm({ collection, inputs, inputsHandlers }: Props) {
  const websiteContext = useContext(WebsiteContext);
  const [settingsModal, setSettingsModal] = useState<string>(null);
  const settingsInput = getById<CollectionInputDTO>(inputs, settingsModal);
  const [saving, setSaving] = useState(false);
  const apiRoot = `/api/websites/${websiteContext.data.id}/collections/${collection.id}/inputs`;

  function inputWithFieldNameExists(input: CollectionInputDTO) {
    return inputs
      .filter((i) => i.fieldName === input.fieldName)
      .filter((i) => i.id !== input.id)
      .length !== 0;
  }

  function closeSettingsModal() {
    if (isTemporaryInput(settingsModal)) {
      inputsHandlers.filter((input) => input.id !== settingsModal);
    }

    setSettingsModal(null);
  }

  function updateInput(id: string) {
    return async (cb: Parameters<UseListStateHandlers<CollectionInputDTO>['applyWhere']>[1]) => {
      setSaving(true);

      const cbData = cb(getById<CollectionInputDTO>(inputs, id));
      if (inputWithFieldNameExists(cbData)) {
        notifications.show({
          message: `Input with field name ${cbData.fieldName} already exists`,
          color: 'red'
        });
        setSaving(false);
        return;
      }

      if (isTemporaryInput(id)) {
        const resp = await postDTO(
          apiRoot,
          CreateCollectionInputResponseDTO,
          () => new CreateUpdateCollectionInputDTO(
            cbData.name,
            cbData.description,
            cbData.fieldName,
            cbData.input,
            cbData.inputConfig,
            cbData.required
          )
        );
        handleFormResponseNotification(resp);

        if (resp.status === 200) {
          inputsHandlers.applyWhere(
            (item) => item.id === id,
            (item, index) => ({
              ...cb(item, index),
              id: resp.body.id,
            }) as CollectionInputDTO
          );

          closeSettingsModal();
        }
      } else {
        const resp = await putDTO(
          `${apiRoot}/${id}`,
          UpdateCollectionInputResponseDTO,
          () => new CreateUpdateCollectionInputDTO(
            cbData.name,
            cbData.description,
            cbData.fieldName,
            cbData.input,
            cbData.inputConfig,
            cbData.required
          )
        );
        handleFormResponseNotification(resp);

        if (resp.status === 200) {
          closeSettingsModal();

          inputsHandlers.applyWhere(
            (item) => item.id === id,
            cb
          );
        }
      }

      setSaving(false);
    };
  }

  async function reorder({ destination, source, draggableId }: DropResult) {
    if (destination === null) return;
    if (source.index === destination.index) return;
    inputsHandlers.reorder({
      from: source.index,
      to: destination.index
    });

    setSaving(true);
    const resp = await patchDTO(
      `${apiRoot}/${draggableId}/order`,
      ReorderCollectionInputResponseDTO,
      () => new ReorderCollectionInputDTO(destination.index)
    );
    handleFormResponseNotification(resp);
    setSaving(false);
  }

  return (
    <Box>
      <HeaderWithAddButton titleProps={{
        order: 2,
        children: 'Collection Inputs'
      }} actionIconProps={{
        children: <IconPlus />,
        onClick: () => showAddInputModal({
          website: websiteContext.data,
          collection,
          addInput: (input) => {
            // Temporary ID only used until the Input is saved
            const id = randomHex(8);

            inputsHandlers.append({
              id,
              collectionId: collection.id,
              name: '',
              description: '',
              fieldName: '',
              input: input.id,
              inputConfig: {},
              required: !input.isVisualOnly
            } as CollectionInputDTO);

            modals.close(ADD_INPUT_MODAL_ID);
            setSettingsModal(id);
          }
        })
      }} tooltipLabel="Add Collection Input" />

      <Paper withBorder p="sm">
        {inputs.length === 0 ? (
          <Text c="dimmed">This Collection does not have any Inputs yet</Text>
        ) : (
          <DragDropContext onDragEnd={reorder}>
            <Droppable droppableId={collection.id}>
              {(provided) => (
                <div {...provided.droppableProps} ref={provided.innerRef}>
                  <Stack gap="sm">
                    {inputs.map((input, i) => (
                      <Draggable isDragDisabled={saving} key={input.id}
                        draggableId={input.id} index={i}>
                        {/* eslint-disable-next-line no-shadow */}
                        {(provided) => (
                          <div ref={provided.innerRef} {...provided.draggableProps}
                            {...provided.dragHandleProps}>
                            <CollectionInputListItem key={input.id} input={input}
                              collection={collection} website={websiteContext.data}
                              openSettings={() => setSettingsModal(input.id)} />
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </Stack>
                </div>
              )}
            </Droppable>
          </DragDropContext>
        )}

        <Modal opened={!!settingsInput} onClose={closeSettingsModal} title="Input Settings"
          // Don't want users closing the modal while the settings are being saved
          closeOnClickOutside={!saving} closeOnEscape={!saving} withCloseButton={!saving}>
          {settingsInput && (
            <>
              <LoadingOverlay visible={saving} />
              <CollectionInputSettingsForm collectionInput={settingsInput}
                close={closeSettingsModal} update={updateInput(settingsInput.id)} />
            </>
          )}
        </Modal>
      </Paper>
    </Box>
  );
}
