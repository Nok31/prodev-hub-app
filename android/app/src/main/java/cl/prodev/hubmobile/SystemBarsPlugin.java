package cl.prodev.hubmobile;

import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.view.Window;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SystemBars")
public class SystemBarsPlugin extends Plugin {

    @PluginMethod
    public void setAppearance(PluginCall call) {
        String topColor = call.getString("topColor");
        String bottomColor = call.getString("bottomColor");
        Boolean darkIconsValue = call.getBoolean("darkIcons");

        if (topColor == null || bottomColor == null) {
            call.reject("topColor y bottomColor son obligatorios");
            return;
        }

        try {
            int top = Color.parseColor(topColor);
            int bottom = Color.parseColor(bottomColor);
            boolean darkIcons = Boolean.TRUE.equals(darkIconsValue);

            getActivity().runOnUiThread(() -> {
                Window window = getActivity().getWindow();

                GradientDrawable background = new GradientDrawable(
                    GradientDrawable.Orientation.TOP_BOTTOM,
                    new int[] { top, bottom }
                );

                window.setBackgroundDrawable(background);
                window.setStatusBarColor(Color.TRANSPARENT);
                window.setNavigationBarColor(Color.TRANSPARENT);

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    window.setStatusBarContrastEnforced(false);
                    window.setNavigationBarContrastEnforced(false);
                }

                WindowInsetsControllerCompat controller =
                    WindowCompat.getInsetsController(window, window.getDecorView());

                controller.setAppearanceLightStatusBars(darkIcons);
                controller.setAppearanceLightNavigationBars(darkIcons);

                call.resolve();
            });
        } catch (IllegalArgumentException exception) {
            call.reject("Color no válido", exception);
        }
    }
}
