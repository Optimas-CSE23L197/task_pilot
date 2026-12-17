import { TouchableOpacity, StyleSheet, View } from 'react-native';
import { Colors } from '../../constants/colors';
import { Radius } from '../../constants/theme';

export default function IconButton({ icon, onPress, variant = 'light', size = 40, style }) {
    const bg = variant === 'primary' ? Colors.primary
        : variant === 'danger' ? Colors.dangerSoft
            : variant === 'light' ? Colors.card : 'transparent';
    const border = variant === 'light' ? Colors.border : 'transparent';
    return (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.7}
            style={[
                styles.btn,
                { width: size, height: size, backgroundColor: bg, borderColor: border },
                style,
            ]}
        >
            {icon}
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    btn: {
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
});