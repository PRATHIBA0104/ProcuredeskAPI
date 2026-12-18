import { useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import type { Vendor } from "@/types";
import { Alert, Screen } from "@/components/ui";
import { VendorForm } from "@/components/VendorForm";
import { useToast } from "@/components/Toast";
import { Title } from "@/components/shared";

export default function NewVendorScreen() {
  const router = useRouter();
  const toast = useToast();
  const { canWrite } = useAuth();
  return (
    <Screen>
      <Title>Add vendor</Title>
      {!canWrite ? (
        <Alert>Your role is read-only, so you cannot add vendors.</Alert>
      ) : (
        <VendorForm
          submitLabel="Add vendor"
          onSubmit={async (payload) => {
            const res = await api.post<{ vendor: Vendor }>("/vendors", payload);
            toast.success("Vendor added");
            router.replace(`/vendors/${res.vendor._id}`);
          }}
        />
      )}
    </Screen>
  );
}
