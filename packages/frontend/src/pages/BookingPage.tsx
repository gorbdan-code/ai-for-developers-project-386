import { Anchor, AppShell, Container, Group, Title } from "@mantine/core";
import { Link } from "react-router";

export default function BookingPage() {
  return (
    <AppShell header={{ height: 60 }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md">
          <Anchor component={Link} to="/" fw={700} size="h4">
            Календарь звонков
          </Anchor>
        </Group>
      </AppShell.Header>
      <AppShell.Main>
        <Container>
          <Title order={1}>Запись на встречу</Title>
        </Container>
      </AppShell.Main>
    </AppShell>
  );
}
