import { Group, Loader } from "@mantine/core";

export function LoadingState({ label = "Загрузка" }: { label?: string }) {
  return (
    <Group role="status" aria-label={label} justify="center" py="md">
      <Loader aria-hidden="true" />
    </Group>
  );
}
