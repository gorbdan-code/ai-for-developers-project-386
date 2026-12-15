import { Alert, Button, Stack, Text } from "@mantine/core";

type ErrorStateProps = {
  message: string;
  onRetry: () => void;
  retryLabel?: string;
};

export function ErrorState({ message, onRetry, retryLabel = "Повторить" }: ErrorStateProps) {
  return (
    <Alert color="red" role="alert">
      <Stack gap="sm">
        <Text>{message}</Text>
        <Button type="button" variant="light" color="red" onClick={onRetry}>
          {retryLabel}
        </Button>
      </Stack>
    </Alert>
  );
}
