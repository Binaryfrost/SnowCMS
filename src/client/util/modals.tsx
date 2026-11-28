import { useState } from 'react';
import { ActionIcon, Box, Button, Group, Paper, Stack, Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconPlus } from '@tabler/icons-react';
import { OpenConfirmModal } from '@mantine/modals/lib/context';
import DeleteResponseDTO from '@binaryfrost/snowcms-client/dto/DeleteResponseDTO';
import type WebsiteDTO from '@binaryfrost/snowcms-client/dto/website/WebsiteDTO';
import type CollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionDTO';
import ShortUuid, { shortenUuid } from '../components/ShortUuid';
import { deleteDTO } from './api';
import InputRegistry, { Input } from '../../common/InputRegistry';
import IconButton from '../components/IconButton';
import SelectMedia, { SelectMediaProps } from '../components/SelectMedia';

export interface DeleteModalOpts {
  url: string
  id: string
  type: string
  additional?: string
  onDelete: () => void
}

export const DELETE_MODAL_ID = 'delete_modal';
function DeleteModal(props: DeleteModalOpts) {
  const [submitting, setSubmitting] = useState(false);

  return (
    <Stack>
      <Box>
        <Text>Are you sure you want to delete {props.type} with ID&nbsp;
          <ShortUuid uuid={props.id} />?</Text>
        {props.additional && <Text mt="xs" mb="xs">{props.additional}</Text>}
        <Text c="dimmed">This action is irreversible.</Text>
      </Box>
      <Group justify="end">
        <Button variant="default" loading={submitting}
          onClick={() => modals.close(DELETE_MODAL_ID)}>Cancel</Button>
        <Button color="red" loading={submitting} onClick={() => {
          setSubmitting(true);
          deleteDTO(props.url, DeleteResponseDTO).then((resp) => {
            if (resp.status !== 200) {
              throw new Error(resp.body.error);
            }

            notifications.show({
              message: `Deleted ${props.type} with ID ${shortenUuid(props.id)}`
            });
            props.onDelete();
            modals.close(DELETE_MODAL_ID);
          }).catch((err) => {
            notifications.show({
              message: `Failed to delete ${props.type} with ID ${shortenUuid(props.id)}: ${err.message || 'An error occurred'}`,
              color: 'red'
            });
          }).finally(() => {
            setSubmitting(false);
          });
        }}>Delete</Button>
      </Group>
    </Stack>
  );
}

export function showDeleteModal(opts: DeleteModalOpts) {
  modals.open({
    title: `Delete ${opts.type}`,
    modalId: DELETE_MODAL_ID,
    // Don't want users to close the modal while a delete request is in progress
    closeOnEscape: false,
    closeOnClickOutside: false,
    withCloseButton: false,
    children: <DeleteModal {...opts} />
  });
}

interface AddInputModalOpts {
  website: WebsiteDTO
  collection: CollectionDTO
  addInput: (input: Input<any>) => void
}

export const ADD_INPUT_MODAL_ID = 'add_input_modal';
export function showAddInputModal(opts: AddInputModalOpts) {
  const inputs = InputRegistry.getAllInputs();

  modals.open({
    title: 'Add Collection Input',
    modalId: ADD_INPUT_MODAL_ID,
    children: (
      <Stack>
        {Object.values(inputs)
          .filter((input) => {
            if (!('isAllowed' in input)) return true;
            return input.isAllowed(opts.website, opts.collection);
          }).map((input) => (
            <Paper withBorder py="xs" px="sm" key={input.id}>
              <Group justify="space-between">
                <Box maw="80%">
                  <Text truncate="end">{input.name}</Text>
                  <Text c="dimmed" truncate="end">ID: {input.id}</Text>
                  {input.description && <Text c="dimmed">{input.description}</Text>}
                </Box>
                <IconButton label="Add Collection Input">
                  <ActionIcon onClick={() => opts.addInput(input)}>
                    <IconPlus />
                  </ActionIcon>
                </IconButton>
              </Group>
            </Paper>
          ))}
      </Stack>
    )
  });
}

export const SELECT_MEDIA_MODAL_ID = 'select_media_modal';
export function showSelectMediaModal({ ...props }: SelectMediaProps) {
  modals.open({
    title: 'Select Media',
    size: 'xl',
    modalId: SELECT_MEDIA_MODAL_ID,
    children: <SelectMedia {...props} />
  });
}

export enum BlockingConfirmModalResult {
  CONFIRM,
  CANCEL
}
export function showBlockingConfirmModal({ ...props }: Omit<OpenConfirmModal, 'onCancel' | 'onConfirm'>) {
  return new Promise((resolve) => {
    modals.openConfirmModal({
      ...props,
      onConfirm: () => resolve(BlockingConfirmModalResult.CONFIRM),
      onCancel: () => resolve(BlockingConfirmModalResult.CANCEL)
    });
  });
}
