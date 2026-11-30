import SwiftUI

struct NativeSetupView: View {
  let client: APIClient
  let identity: Identity
  var body: some View {
    COSList {
      Section {
        VStack(alignment: .leading, spacing: 14) {
          Text("Make COS your own.")
            .font(.custom("IowanOldStyle-Roman", size: 34, relativeTo: .largeTitle))
          Text(
            "Connect the tools you work with, choose your AI account, and give COS the context it needs."
          )
          .foregroundStyle(.secondary)
        }.padding(.vertical, 12)
      }.listRowBackground(COSTheme.paper)
      Section("Connect your work") {
        NavigationLink {
          NativeConnectedApps(client: client)
        } label: {
          setupLabel("Connect apps", "Bring your tools into COS.", "square.stack.3d.up")
        }
        NavigationLink {
          NativeSlackAccountView(client: client)
        } label: {
          NativeServiceLabel(service: "slack") {
            setupText("Connect your Slack account", "Let COS work with your Slack context.")
          }
        }
        NavigationLink {
          NativeKeychainView(client: client)
        } label: {
          setupLabel(
            "Manage credentials", "Review access and share credentials with a purpose.", "key")
        }
      }
      Section("Choose how COS works") {
        NavigationLink {
          NativeModelAccountsView(client: client)
        } label: {
          setupLabel(
            "AI accounts", "Use workspace access or connect your own account.", "person.crop.circle"
          )
        }
        NavigationLink {
          RuntimeControlsView(client: client, scopeID: "personal:\(identity.user)")
        } label: {
          setupLabel(
            "Model and effort", "Choose the defaults for your conversations.", "slider.horizontal.3"
          )
        }
        NavigationLink {
          NativeMemoryView(client: client)
        } label: {
          setupLabel("Memory", "Review what COS remembers and add useful context.", "brain")
        }
      }
      Section {
        Text("You can start a conversation at any time and return here from Settings.")
          .font(.footnote).foregroundStyle(.secondary)
      }.listRowBackground(COSTheme.paper)
    }.navigationTitle("Set up COS").scrollContentBackground(.hidden).background(COSTheme.paper)
  }
  private func setupLabel(_ title: String, _ detail: String, _ icon: String) -> some View {
    Label {
      setupText(title, detail)
    } icon: {
      Image(systemName: icon).foregroundStyle(COSTheme.ink)
    }
  }
  private func setupText(_ title: String, _ detail: String) -> some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(title).font(.headline)
      Text(detail).font(.subheadline).foregroundStyle(.secondary)
    }.padding(.vertical, 8)
  }
}
