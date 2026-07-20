# Notifications runtime mature

`NotificationsRuntimeCenter` is mountable without application stores. Integrators inject real approval, automation-event, runtime-error, task-navigation, and Electron notification bridges through `NotificationSources`.

Missing sources remain `unavailable`. The controller never creates placeholder approvals or notifications, never assumes an action succeeded, and never sends a system notification automatically. Approval items leave the queue only after the injected bridge returns `status: "resolved"`. Commands, path-bearing fields, credentials, and arbitrary details are reduced to bounded safety summaries before entering the view model.
