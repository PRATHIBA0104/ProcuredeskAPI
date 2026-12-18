import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { api, downloadAndShare, errorMessage } from "@/lib/api";
import { formatBytes } from "@/lib/contractMeta";
import { formatDate } from "@/lib/format";
import { colors, space } from "@/lib/theme";
import type { ContractDocument } from "@/types";
import { Alert, Button, Card, CardHeader, ConfirmDialog, ListRow, Muted, Row } from "./ui";
import { useToast } from "./Toast";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = /\.(pdf|doc|docx)$/i;

export function DocumentsPanel({ contractId, documents, onChanged }: { contractId: string; documents: ContractDocument[]; onChanged: () => void }) {
  const { canWrite, canManage } = useAuth();
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [removing, setRemoving] = useState<ContractDocument | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeError, setRemoveError] = useState("");

  async function pick() {
    setError("");
    const res = await DocumentPicker.getDocumentAsync({
      type: [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const file = res.assets[0];
    // The server re-checks everything (including the real file content); these checks save a round trip.
    if (!ALLOWED.test(file.name)) return setError("Only PDF, DOC and DOCX files are allowed.");
    if (typeof file.size === "number" && file.size > MAX_BYTES) return setError("The file is larger than 10 MB.");
    if (file.size === 0) return setError("The file is empty.");

    const form = new FormData();
    if (Platform.OS === "web") {
      const blob = await (await fetch(file.uri)).blob();
      form.append("file", blob, file.name);
    } else {
      // React Native's FormData accepts {uri, name, type} and streams the file from disk.
      form.append("file", { uri: file.uri, name: file.name, type: file.mimeType ?? "application/octet-stream" } as unknown as Blob);
    }
    setUploading(true);
    try {
      await api.upload(`/contracts/${contractId}/documents`, form);
      toast.success("Document uploaded");
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  async function download(doc: ContractDocument) {
    setBusyId(doc._id);
    try {
      await downloadAndShare(`/contracts/${contractId}/documents/${doc._id}`, doc.originalName);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId("");
    }
  }

  async function confirmRemove() {
    if (!removing) return;
    setRemoveBusy(true);
    setRemoveError("");
    try {
      await api.delete(`/contracts/${contractId}/documents/${removing._id}`);
      toast.success("Document removed");
      setRemoving(null);
      onChanged();
    } catch (err) {
      setRemoveError(errorMessage(err));
    } finally {
      setRemoveBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader title="Documents" description="PDF, DOC or DOCX, up to 10 MB each." />
      {canWrite && (
        <View style={{ padding: space.lg, paddingBottom: 0 }}>
          <Button title="Upload document" icon="cloud-upload-outline" variant="secondary" onPress={pick} loading={uploading} />
        </View>
      )}
      {error ? (
        <View style={{ padding: space.lg, paddingBottom: 0 }}>
          <Alert>{error}</Alert>
        </View>
      ) : null}
      {documents.length === 0 ? (
        <View style={{ padding: space.lg }}>
          <Muted>No documents attached yet.</Muted>
        </View>
      ) : (
        documents.map((d) => (
          <ListRow key={d._id}>
            <Row style={{ justifyContent: "space-between" }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "600", color: colors.text }} numberOfLines={2}>
                  {d.originalName}
                </Text>
                <Muted>
                  {formatBytes(d.size)} · uploaded {formatDate(d.uploadedAt)}
                </Muted>
              </View>
              <Pressable onPress={() => void download(d)} disabled={busyId === d._id} accessibilityLabel={`Download ${d.originalName}`} hitSlop={8} style={{ padding: 8 }}>
                <Ionicons name={busyId === d._id ? "hourglass-outline" : "download-outline"} size={22} color={colors.primary} />
              </Pressable>
              {canManage && (
                <Pressable
                  onPress={() => {
                    setRemoveError("");
                    setRemoving(d);
                  }}
                  accessibilityLabel={`Remove ${d.originalName}`}
                  hitSlop={8}
                  style={{ padding: 8 }}
                >
                  <Ionicons name="trash-outline" size={22} color={colors.danger} />
                </Pressable>
              )}
            </Row>
          </ListRow>
        ))
      )}
      <ConfirmDialog open={removing !== null} title="Remove this document?" confirmLabel="Remove" danger busy={removeBusy} error={removeError} onConfirm={confirmRemove} onCancel={() => setRemoving(null)}>
        {`${removing?.originalName ?? "The document"} will be permanently deleted.`}
      </ConfirmDialog>
    </Card>
  );
}
