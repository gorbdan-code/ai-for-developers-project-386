import { AppShell, Container, Group, MantineProvider, Text, Title } from "@mantine/core";
import { useEffect, useState } from "react";
import { getHealth } from "./api/generated/sdk.gen";

type BackendStatus = "loading" | "ok" | "unavailable";

export default function App() {
  const [backendStatus, setBackendStatus] = useState<BackendStatus>("loading");

  useEffect(() => {
    let ignore = false;

    getHealth()
      .then(({ data }) => {
        if (!ignore) {
          setBackendStatus(data?.status === "ok" ? "ok" : "unavailable");
        }
      })
      .catch(() => {
        if (!ignore) {
          setBackendStatus("unavailable");
        }
      });

    return () => {
      ignore = true;
    };
  }, []);

  return (
    <MantineProvider>
      <AppShell header={{ height: 60 }} padding="md">
        <AppShell.Header>
          <Group h="100%" px="md">
            <Title order={1} size="h4">
              Call Calendar
            </Title>
          </Group>
        </AppShell.Header>
        <AppShell.Main>
          <Container>
            <Text>Backend status: {backendStatus}</Text>
          </Container>
        </AppShell.Main>
      </AppShell>
    </MantineProvider>
  );
}
