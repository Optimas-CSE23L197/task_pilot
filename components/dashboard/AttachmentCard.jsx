import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { FileText, Image as ImageIcon, FileSpreadsheet, Download, X } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/theme';

const ICONS = {
    image: ImageIcon,
    sheet: FileSpreadsheet,
    pdf: FileText,
    default: FileText,
};

export default function AttachmentCard({ name, type = 'default', size, onRemove, onPress }) {
    const Icon = ICONS[type] || ICONS.default;
    return (
        <TouchableOpacity onPress={onPress} activeOpacity={0.7} style={styles.card}>
            <View style={styles.iconWrap}>
                <Icon size={18} color={Colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{name}</Text>
                {size && <Text style={styles.size}>{size}</Text>}
            </View>
            {onRemove ? (
                <TouchableOpacity onPress={onRemove} hitSlop={10}>
                    <X size={16} color={Colors.textSecondary} />
                </TouchableOpacity>
            ) : (
                <Download size={16} color={Colors.textSecondary} />
            )}
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.md,
        padding: Spacing.md,
        backgroundColor: Colors.card,
        borderRadius: Radius.md,
        borderWidth: 1,
        borderColor: Colors.border,
        marginBottom: Spacing.sm,
    },
    iconWrap: {
        width: 36, height: 36, borderRadius: 8,
        backgroundColor: Colors.primarySoft,
        alignItems: 'center', justifyContent: 'center',
    },
    name: { fontSize: 13, fontWeight: '600', color: Colors.text },
    size: { fontSize: 11, color: Colors.textSecondary, marginTop: 1 },
});