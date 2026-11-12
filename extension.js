//    Power Profile Indicator
//    GNOME Shell extension
//    @fthx 2026 with help of @fmuellner


import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';


export default class PowerProfileIndicatorExtension {
    _syncIndicator() {
        if (!this._toggle || !this._indicator)
            return;

        this._indicator.icon_name = this._toggle.iconName;
        this._indicator.visible = this._toggle.visible;
    }

    _setProfile(profile) {
        if (this._toggle?._proxy)
            this._toggle._proxy.ActiveProfile = profile;
    }

    _onScroll(event) {
        const activeProfile = this._toggle?._proxy?.ActiveProfile;
        const availableProfiles = this._toggle?._proxy?.Profiles?.map(p => p.Profile.unpack());
        if (!availableProfiles)
            return Clutter.EVENT_PROPAGATE;
        const activeProfileIndex = availableProfiles.indexOf(activeProfile);

        let newProfile = activeProfile;

        switch (event?.get_scroll_direction()) {
            case Clutter.ScrollDirection.UP:
                newProfile = availableProfiles[Math.max(activeProfileIndex - 1, 0)];
                this._setProfile(newProfile);
                return Clutter.EVENT_STOP;
            case Clutter.ScrollDirection.DOWN:
                newProfile = availableProfiles[Math.min(activeProfileIndex + 1, availableProfiles.length - 1)];
                this._setProfile(newProfile);
                return Clutter.EVENT_STOP;
        }

        return Clutter.EVENT_PROPAGATE;
    }

    enable() {
        this._initTimeout = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 100, () => {
            const powerProfiles = Main.panel.statusArea.quickSettings._powerProfiles;
            this._toggle = powerProfiles?._powerProfilesToggle ??
                powerProfiles?.quickSettingsItems?.[0];

            if (!powerProfiles || !this._toggle)
                return GLib.SOURCE_CONTINUE;

            this._initTimeout = null;
            this._indicator = powerProfiles._indicator;

            // GNOME 46 has the power-profile quick toggle, but does not
            // create a corresponding panel icon.
            if (!this._indicator) {
                this._indicator = powerProfiles._addIndicator();
                this._ownsIndicator = true;
            }

            this._indicator.reactive = true;
            // Align the icon with the other panel indicators.
            this._indicator.translation_y = 2;
            this._syncIndicator();

            // Keep the profile icon immediately to the left of the
            // battery/system indicator in the panel.
            const indicators = powerProfiles.get_parent();
            const battery = Main.panel.statusArea.quickSettings._system;
            if (indicators && battery?.get_parent() === indicators)
                indicators.insert_child_below(powerProfiles, battery);

            this._toggle.connectObject(
                'notify::icon-name', () => this._syncIndicator(),
                'notify::visible', () => this._syncIndicator(), this);
            this._indicator.connectObject(
                'scroll-event', (actor, event) => this._onScroll(event), this);
            return GLib.SOURCE_REMOVE;
        });
    }

    disable() {
        if (this._initTimeout)
            GLib.source_remove(this._initTimeout);
        this._initTimeout = null;

        if (this._toggle && this._indicator) {
            this._toggle.disconnectObject(this);
            this._indicator.disconnectObject(this);

            this._indicator.reactive = false;
            this._indicator.translation_y = 0;

            if (this._ownsIndicator)
                this._indicator.destroy();
            else
                this._indicator.visible = this._toggle.checked;

            this._toggle = null;
            this._indicator = null;
            this._ownsIndicator = false;
        }
    }
}
