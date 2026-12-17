import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { UploadCloud } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, Typography } from '../../constants/theme';
import AttachmentCard from '../tasks/AttachmentCard';

export default function AttachmentUploader({ label = 'Attachments', files = [], onAdd, onRemove }) {
    return (
        <View style={{ marginBottom: Spacing.md }}>
            <Text style={Typography.label}>{label}</Text>

            {files.map((f) => (
                <AttachmentCard key={f.id} {...f} onRemove={() => onRemove?.(f.id)} />
            ))}

            <TouchableOpacity style={styles.drop} onPress={onAdd} activeOpacity={0.7}>
                <UploadCloud size={20} color={Colors.primary} />
                <Text style={styles.title}>Tap to upload</Text>
                <Text style={styles.sub}>PDF, PNG, JPG · Max 10MB</Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    drop: {
        borderWidth: 1.5,
        borderColor: Colors.border,
        borderStyle: 'dashed',
        borderRadius: Radius.md,
        paddingVertical: Spacing.xl,
        alignItems: 'center',
        gap: 4,
        backgroundColor: Colors.card,
        marginTop: Spacing.sm,
    },
    title: { fontSize: 13, fontWeight: '600', color: Colors.text },
    sub: { fontSize: 11, color: Colors.textSecondary },
});