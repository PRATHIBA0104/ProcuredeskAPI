import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import type { Vendor } from "@/types";
import { Alert, ErrorState, Loading, Screen } from "@/components/ui";
import { VendorForm } from "@/components/VendorForm";
import { useToast } from "@/components/Toast";
import { Title } from "@/components/shared";

export default function EditVendorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { canWrite } = useAuth();
  const { data, error, reload } = useApi<{ vendor: Vendor }>(`/vendors/${id}`);
  return (
    <Screen>
      <Title>Edit vendor</Title>
      {!canWrite ? (
        <Alert>Your role is read-only, so you cannot edit vendors.</Alert>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data ? (
        <Loading />
      ) : (
        <VendorForm
          initial={data.vendor}
          submitLabel="Save changes"
          onSubmit={async (payload) => {
            await api.patch(`/vendors/${id}`, payload);
            toast.success("Vendor updated");
            router.back();
          }}
        />
      )}
    </Screen>
  );
}
