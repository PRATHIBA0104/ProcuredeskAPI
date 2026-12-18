import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import type { Contract } from "@/types";
import { Alert, ErrorState, Loading, Screen } from "@/components/ui";
import { ContractForm } from "@/components/ContractForm";
import { useToast } from "@/components/Toast";
import { Title } from "@/components/shared";

export default function EditContractScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { canWrite } = useAuth();
  const { data, error, reload } = useApi<{ contract: Contract }>(`/contracts/${id}`);
  return (
    <Screen>
      <Title>Edit contract</Title>
      {!canWrite ? (
        <Alert>Your role is read-only, so you cannot edit contracts.</Alert>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data ? (
        <Loading />
      ) : data.contract.status === "terminated" ? (
        <Alert>A terminated contract can no longer be edited.</Alert>
      ) : (
        <ContractForm
          initial={data.contract}
          submitLabel="Save changes"
          onSubmit={async (payload) => {
            await api.patch(`/contracts/${id}`, payload);
            toast.success("Contract updated");
            router.back();
          }}
        />
      )}
    </Screen>
  );
}
