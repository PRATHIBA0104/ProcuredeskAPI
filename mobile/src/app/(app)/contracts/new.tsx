import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import type { Contract } from "@/types";
import { Alert, Screen } from "@/components/ui";
import { ContractForm } from "@/components/ContractForm";
import { useToast } from "@/components/Toast";
import { Title } from "@/components/shared";

export default function NewContractScreen() {
  const router = useRouter();
  const toast = useToast();
  const { canWrite } = useAuth();
  const { vendorId } = useLocalSearchParams<{ vendorId?: string }>();
  return (
    <Screen>
      <Title>Add contract</Title>
      {!canWrite ? (
        <Alert>Your role is read-only, so you cannot add contracts.</Alert>
      ) : (
        <ContractForm
          presetVendorId={vendorId}
          submitLabel="Create contract"
          onSubmit={async (payload) => {
            const res = await api.post<{ contract: Contract }>("/contracts", payload);
            toast.success("Contract created");
            router.replace(`/contracts/${res.contract._id}`);
          }}
        />
      )}
    </Screen>
  );
}
