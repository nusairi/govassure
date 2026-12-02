<#
.SYNOPSIS
  Read-only discovery commands from the GOV Assured Infrastructure Discovery & Assessment reference model.
.DESCRIPTION
  Dot-source this file to define the functions:   . .\infra-discovery-readonly.ps1
  Nothing runs when the file is loaded. Each function only reads configuration
  (Get-GPOReport writes one local report file). Run with a read-only account, agree it with the system owner first,
  and keep the output as evidence with the date and the account used.
  List the functions with:   Get-Command Get-Ida*
.NOTES
  Needs the module named in each function (RSAT, Az, Microsoft Graph, PowerCLI). Microsoft Graph functions assume
  Connect-MgGraph has been run with read-only scopes, for example Directory.Read.All and Policy.Read.All.
  Az functions assume Connect-AzAccount with Reader access. Review every command before running it.
#>

function Get-IdaAdforest {
  <#
  .SYNOPSIS
    Forest overview (Identity)
  .NOTES
    Module: ActiveDirectory (RSAT)
    Reference: https://learn.microsoft.com/en-us/powershell/module/activedirectory/get-adforest
  #>
  [CmdletBinding()]
  param()
  Get-ADForest | Select-Object Name, ForestMode, SchemaMaster, DomainNamingMaster, Domains, GlobalCatalogs
}

function Get-IdaAddomain {
  <#
  .SYNOPSIS
    Domain and FSMO holders (Identity)
  .NOTES
    Module: ActiveDirectory (RSAT)
    Reference: https://learn.microsoft.com/en-us/powershell/module/activedirectory/get-addomain
  #>
  [CmdletBinding()]
  param()
  Get-ADDomain | Select-Object DNSRoot, DomainMode, PDCEmulator, RIDMaster, InfrastructureMaster
}

function Get-IdaAddc {
  <#
  .SYNOPSIS
    Domain controllers (Identity)
  .NOTES
    Module: ActiveDirectory (RSAT)
    Reference: https://learn.microsoft.com/en-us/powershell/module/activedirectory/get-addomaincontroller
  #>
  [CmdletBinding()]
  param()
  Get-ADDomainController -Filter * |
    Select-Object HostName, Site, OperatingSystem, IsGlobalCatalog, IsReadOnly
}

function Get-IdaAdrepl {
  <#
  .SYNOPSIS
    Replication failures (Identity)
  .NOTES
    Module: ActiveDirectory (RSAT)
    Reference: https://learn.microsoft.com/en-us/powershell/module/activedirectory/get-adreplicationfailure
  #>
  [CmdletBinding()]
  param()
  Get-ADReplicationFailure -Scope Domain -Target (Get-ADDomain).DNSRoot |
    Select-Object Server, Partner, FirstFailureTime, FailureCount, LastError
}

function Get-IdaDcdiag {
  <#
  .SYNOPSIS
    DC health (quiet mode shows only errors) (Identity)
  .NOTES
    Module: Built in on DCs / RSAT
    Reference: https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/dcdiag
  #>
  [CmdletBinding()]
  param()
  dcdiag /q
}

function Get-IdaDfsrmig {
  <#
  .SYNOPSIS
    SYSVOL replication state (Identity)
  .NOTES
    Module: Built in on DCs
    'Eliminated' means SYSVOL already uses DFSR.
    Reference: https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/dfsrmig
  #>
  [CmdletBinding()]
  param()
  dfsrmig /GetGlobalState
}

function Get-IdaAdtrust {
  <#
  .SYNOPSIS
    Trusts (Identity)
  .NOTES
    Module: ActiveDirectory (RSAT)
    Reference: https://learn.microsoft.com/en-us/powershell/module/activedirectory/get-adtrust
  #>
  [CmdletBinding()]
  param()
  Get-ADTrust -Filter * |
    Select-Object Name, Direction, TrustType, ForestTransitive, SelectiveAuthentication, SIDFilteringQuarantined
}

function Get-IdaAdgroupmember {
  <#
  .SYNOPSIS
    Privileged group membership (Identity)
  .NOTES
    Module: ActiveDirectory (RSAT)
    Enterprise Admins and Schema Admins exist only in the forest root domain.
    Reference: https://learn.microsoft.com/en-us/powershell/module/activedirectory/get-adgroupmember
  #>
  [CmdletBinding()]
  param()
  'Domain Admins','Enterprise Admins','Schema Admins','Administrators' | ForEach-Object {
    $g = $_
    Get-ADGroupMember -Identity $g -Recursive |
      Select-Object @{n='Group';e={$g}}, Name, SamAccountName, objectClass
  }
}

function Get-IdaSearchad {
  <#
  .SYNOPSIS
    Inactive enabled users (90 days) (Identity)
  .NOTES
    Module: ActiveDirectory (RSAT)
    Reference: https://learn.microsoft.com/en-us/powershell/module/activedirectory/search-adaccount
  #>
  [CmdletBinding()]
  param()
  Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly |
    Where-Object Enabled | Select-Object Name, SamAccountName, LastLogonDate
}

function Get-IdaAddeleg {
  <#
  .SYNOPSIS
    Computers trusted for unconstrained delegation (Identity)
  .NOTES
    Module: ActiveDirectory (RSAT)
    Domain controllers appear here by design; look for anything else.
    Reference: https://learn.microsoft.com/en-us/powershell/module/activedirectory/get-adcomputer
  #>
  [CmdletBinding()]
  param()
  Get-ADComputer -Filter 'TrustedForDelegation -eq $true' -Properties TrustedForDelegation |
    Select-Object Name, DistinguishedName
}

function Get-IdaAdpwdpol {
  <#
  .SYNOPSIS
    Default domain password policy (Identity)
  .NOTES
    Module: ActiveDirectory (RSAT)
    Reference: https://learn.microsoft.com/en-us/powershell/module/activedirectory/get-addefaultdomainpasswordpolicy
  #>
  [CmdletBinding()]
  param()
  Get-ADDefaultDomainPasswordPolicy
}

function Get-IdaGpo {
  <#
  .SYNOPSIS
    GPO inventory (Identity)
  .NOTES
    Module: GroupPolicy (RSAT)
    Reference: https://learn.microsoft.com/en-us/powershell/module/grouppolicy/get-gpo
  #>
  [CmdletBinding()]
  param()
  Get-GPO -All | Select-Object DisplayName, GpoStatus, CreationTime, ModificationTime |
    Sort-Object ModificationTime
}

function Get-IdaGporeport {
  <#
  .SYNOPSIS
    HTML report of all GPOs (Identity)
  .NOTES
    Module: GroupPolicy (RSAT)
    Reads AD and writes one local file. Store it under the engagement's data handling rules.
    Reference: https://learn.microsoft.com/en-us/powershell/module/grouppolicy/get-gporeport
  #>
  [CmdletBinding()]
  param()
  Get-GPOReport -All -ReportType Html -Path .\gpo-report.html
}

function Get-IdaMgorg {
  <#
  .SYNOPSIS
    Tenant and hybrid sync status (Identity)
  .NOTES
    Module: Microsoft.Graph
    Reference: https://learn.microsoft.com/en-us/powershell/module/microsoft.graph.identity.directorymanagement/get-mgorganization
  #>
  [CmdletBinding()]
  param()
  Connect-MgGraph -Scopes 'Organization.Read.All'
  Get-MgOrganization |
    Select-Object DisplayName, OnPremisesSyncEnabled, OnPremisesLastSyncDateTime
}

function Get-IdaMgca {
  <#
  .SYNOPSIS
    Conditional Access policies (Identity)
  .NOTES
    Module: Microsoft.Graph
    Reference: https://learn.microsoft.com/en-us/powershell/module/microsoft.graph.identity.signins/get-mgidentityconditionalaccesspolicy
  #>
  [CmdletBinding()]
  param()
  Connect-MgGraph -Scopes 'Policy.Read.All'
  Get-MgIdentityConditionalAccessPolicy -All | Select-Object DisplayName, State
}

function Get-IdaMgroles {
  <#
  .SYNOPSIS
    Global Administrator members (Identity)
  .NOTES
    Module: Microsoft.Graph
    Shows active assignments only; PIM-eligible assignments need a separate query. The Id is always listed: a blank name means the property could not be read, not that the role is empty. Members can be users, groups or service principals.
    Reference: https://learn.microsoft.com/en-us/powershell/module/microsoft.graph.identity.directorymanagement/get-mgdirectoryrolemember
  #>
  [CmdletBinding()]
  param()
  Connect-MgGraph -Scopes 'RoleManagement.Read.Directory','User.ReadBasic.All'
  $role = Get-MgDirectoryRole -Filter "displayName eq 'Global Administrator'"
  Get-MgDirectoryRoleMember -DirectoryRoleId $role.Id -All |
    Select-Object Id, @{n='Type';e={$_.AdditionalProperties['@odata.type']}},
      @{n='UserPrincipalName';e={$_.AdditionalProperties['userPrincipalName']}}, @{n='DisplayName';e={$_.AdditionalProperties['displayName']}}
}

function Get-IdaAdservers {
  <#
  .SYNOPSIS
    Windows servers in AD with OS version (Servers)
  .NOTES
    Module: ActiveDirectory (RSAT)
    Reference: https://learn.microsoft.com/en-us/powershell/module/activedirectory/get-adcomputer
  #>
  [CmdletBinding()]
  param()
  Get-ADComputer -Filter 'OperatingSystem -like "*Server*"' -Properties OperatingSystem, OperatingSystemVersion, LastLogonDate |
    Select-Object Name, OperatingSystem, OperatingSystemVersion, LastLogonDate |
    Sort-Object OperatingSystem
}

function Get-IdaAzgraphvm {
  <#
  .SYNOPSIS
    Azure VMs and Arc servers across subscriptions (Servers)
  .NOTES
    Module: Az.ResourceGraph
    For more than 1,000 rows, page through the results with -SkipToken.
    Reference: https://learn.microsoft.com/en-us/powershell/module/az.resourcegraph/search-azgraph
  #>
  [CmdletBinding()]
  param()
  Search-AzGraph -First 1000 -Query "Resources
   | where type =~ 'microsoft.compute/virtualmachines' or type =~ 'microsoft.hybridcompute/machines'
   | project name, type, location, resourceGroup, subscriptionId"
}

function Get-IdaHotfix {
  <#
  .SYNOPSIS
    Most recent updates on a server (Servers)
  .NOTES
    Module: Built in
    Lists only updates recorded by Win32_QuickFixEngineering. Use the patch tool's own report for compliance.
    Reference: https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/get-hotfix
  #>
  [CmdletBinding()]
  param()
  Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 5 HotFixID, Description, InstalledOn
}

function Get-IdaSmb1 {
  <#
  .SYNOPSIS
    Is SMBv1 enabled? (Servers)
  .NOTES
    Module: SmbShare (built in)
    Reference: https://learn.microsoft.com/en-us/powershell/module/smbshare/get-smbserverconfiguration
  #>
  [CmdletBinding()]
  param()
  Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol, EnableSMB2Protocol
}

function Get-IdaWinfeature {
  <#
  .SYNOPSIS
    Installed roles and features (Servers)
  .NOTES
    Module: ServerManager (built in)
    Reference: https://learn.microsoft.com/en-us/powershell/module/servermanager/get-windowsfeature
  #>
  [CmdletBinding()]
  param()
  Get-WindowsFeature | Where-Object Installed | Select-Object Name, DisplayName
}

function Get-IdaDnszone {
  <#
  .SYNOPSIS
    DNS zones and dynamic update setting (Networking)
  .NOTES
    Module: DnsServer (RSAT)
    Reference: https://learn.microsoft.com/en-us/powershell/module/dnsserver/get-dnsserverzone
  #>
  [CmdletBinding()]
  param([Parameter(Mandatory)][string]$DnsServer)
  Get-DnsServerZone -ComputerName $DnsServer |
    Select-Object ZoneName, ZoneType, IsDsIntegrated, DynamicUpdate, IsReverseLookupZone
}

function Get-IdaDnsfwd {
  <#
  .SYNOPSIS
    DNS forwarders (Networking)
  .NOTES
    Module: DnsServer (RSAT)
    Reference: https://learn.microsoft.com/en-us/powershell/module/dnsserver/get-dnsserverforwarder
  #>
  [CmdletBinding()]
  param([Parameter(Mandatory)][string]$DnsServer)
  Get-DnsServerForwarder -ComputerName $DnsServer
}

function Get-IdaDnsscav {
  <#
  .SYNOPSIS
    DNS scavenging settings (Networking)
  .NOTES
    Module: DnsServer (RSAT)
    Reference: https://learn.microsoft.com/en-us/powershell/module/dnsserver/get-dnsserverscavenging
  #>
  [CmdletBinding()]
  param([Parameter(Mandatory)][string]$DnsServer)
  Get-DnsServerScavenging -ComputerName $DnsServer
}

function Get-IdaDhcp {
  <#
  .SYNOPSIS
    DHCP servers, scope use and failover (Networking)
  .NOTES
    Module: DhcpServer (RSAT)
    Reference: https://learn.microsoft.com/en-us/powershell/module/dhcpserver/get-dhcpserverv4scopestatistics
  #>
  [CmdletBinding()]
  param([Parameter(Mandatory)][string]$DhcpServer)
  Get-DhcpServerInDC
  Get-DhcpServerv4ScopeStatistics -ComputerName $DhcpServer |
    Select-Object ScopeId, PercentageInUse, Free, InUse
  Get-DhcpServerv4Failover -ComputerName $DhcpServer
}

function Get-IdaAzvnet {
  <#
  .SYNOPSIS
    Azure VNets and address spaces (Networking)
  .NOTES
    Module: Az.Network
    Reference: https://learn.microsoft.com/en-us/powershell/module/az.network/get-azvirtualnetwork
  #>
  [CmdletBinding()]
  param()
  Get-AzVirtualNetwork | Select-Object Name, ResourceGroupName, Location,
    @{n='AddressSpace';e={$_.AddressSpace.AddressPrefixes -join ', '}}
}

function Get-IdaAznsg {
  <#
  .SYNOPSIS
    NSG inbound allow rules from any source or the internet (Networking)
  .NOTES
    Module: Az.Network
    Default rules are not in SecurityRules. They allow inbound traffic only from inside the VNet and from the Azure load balancer.
    Reference: https://learn.microsoft.com/en-us/powershell/module/az.network/get-aznetworksecuritygroup
  #>
  [CmdletBinding()]
  param()
  $open = '*','Internet','0.0.0.0/0'
  Get-AzNetworkSecurityGroup | ForEach-Object {
    $nsg = $_
    $nsg.SecurityRules | Where-Object {
      $_.Direction -eq 'Inbound' -and $_.Access -eq 'Allow' -and
      (@($_.SourceAddressPrefix) | Where-Object { $_ -in $open })
    } | Select-Object @{n='NSG';e={$nsg.Name}}, Name, Priority,
        @{n='Ports';e={$_.DestinationPortRange -join ','}}
  }
}

function Get-IdaAzgw {
  <#
  .SYNOPSIS
    VPN gateways and connection status (Networking)
  .NOTES
    Module: Az.Network
    Reference: https://learn.microsoft.com/en-us/powershell/module/az.network/get-azvirtualnetworkgatewayconnection
  #>
  [CmdletBinding()]
  param([Parameter(Mandatory)][string]$ResourceGroupName, [Parameter(Mandatory)][string]$ConnectionName)
  Get-AzVirtualNetworkGateway -ResourceGroupName $ResourceGroupName |
    Select-Object Name, GatewayType, VpnType, ActiveActive, EnableBgp, @{n='Sku';e={$_.Sku.Name}}
  Get-AzVirtualNetworkGatewayConnection -Name $ConnectionName -ResourceGroupName $ResourceGroupName |
    Select-Object Name, ConnectionType, ConnectionStatus, EgressBytesTransferred, IngressBytesTransferred
}

function Get-IdaHvhost {
  <#
  .SYNOPSIS
    Hyper-V host settings (Virtualisation)
  .NOTES
    Module: Hyper-V
    Reference: https://learn.microsoft.com/en-us/powershell/module/hyper-v/get-vmhost
  #>
  [CmdletBinding()]
  param()
  Get-VMHost | Select-Object ComputerName, LogicalProcessorCount, MemoryCapacity, VirtualMachinePath
}

function Get-IdaHvvm {
  <#
  .SYNOPSIS
    Hyper-V VM inventory (Virtualisation)
  .NOTES
    Module: Hyper-V
    Module-qualified because VMware PowerCLI also has a Get-VM command.
    Reference: https://learn.microsoft.com/en-us/powershell/module/hyper-v/get-vm
  #>
  [CmdletBinding()]
  param()
  Hyper-V\Get-VM | Select-Object Name, State, Generation, Version, Uptime
}

function Get-IdaClusternode {
  <#
  .SYNOPSIS
    Failover cluster nodes (Virtualisation)
  .NOTES
    Module: FailoverClusters
    Reference: https://learn.microsoft.com/en-us/powershell/module/failoverclusters/get-clusternode
  #>
  [CmdletBinding()]
  param()
  Get-ClusterNode | Select-Object Name, State
}

function Get-IdaHvsnap {
  <#
  .SYNOPSIS
    Hyper-V checkpoints (snapshots) by age (Virtualisation)
  .NOTES
    Module: Hyper-V
    Reference: https://learn.microsoft.com/en-us/powershell/module/hyper-v/get-vmsnapshot
  #>
  [CmdletBinding()]
  param()
  Hyper-V\Get-VM | Get-VMSnapshot | Select-Object VMName, Name, CreationTime | Sort-Object CreationTime
}

function Get-IdaVmware {
  <#
  .SYNOPSIS
    VMware hosts, VMs and snapshots (PowerCLI) (Virtualisation)
  .NOTES
    Module: VMware PowerCLI
    Use a read-only vCenter role. Check the PowerCLI documentation for your version.
  #>
  [CmdletBinding()]
  param([Parameter(Mandatory)][string]$VCenter)
  Connect-VIServer -Server $VCenter
  Get-VMHost | Select-Object Name, Version, Build, ConnectionState
  VMware.VimAutomation.Core\Get-VM | Select-Object Name, PowerState, NumCpu, MemoryGB
  VMware.VimAutomation.Core\Get-VM | Get-Snapshot | Select-Object VM, Name, Created, SizeGB
}

function Get-IdaMgdomain {
  <#
  .SYNOPSIS
    Tenant domains (Microsoft 365)
  .NOTES
    Module: Microsoft.Graph
    Reference: https://learn.microsoft.com/en-us/powershell/module/microsoft.graph.identity.directorymanagement/get-mgdomain
  #>
  [CmdletBinding()]
  param()
  Connect-MgGraph -Scopes 'Domain.Read.All'
  Get-MgDomain -All | Select-Object Id, IsVerified, IsDefault, AuthenticationType
}

function Get-IdaDmarc {
  <#
  .SYNOPSIS
    DMARC and SPF records (Microsoft 365)
  .NOTES
    Module: DnsClient (built in)
    Reference: https://learn.microsoft.com/en-us/powershell/module/dnsclient/resolve-dnsname
  #>
  [CmdletBinding()]
  param([Parameter(Mandatory)][string]$Domain)
  Resolve-DnsName -Name "_dmarc.$Domain" -Type TXT
  Resolve-DnsName -Name $Domain -Type TXT | Where-Object { $_.Strings -match '^v=spf1' }
}

function Get-IdaUal {
  <#
  .SYNOPSIS
    Unified audit log ingestion (Microsoft 365)
  .NOTES
    Module: ExchangeOnlineManagement
    Reference: https://learn.microsoft.com/en-us/powershell/module/exchange/get-adminauditlogconfig
  #>
  [CmdletBinding()]
  param()
  Connect-ExchangeOnline
  Get-AdminAuditLogConfig | Select-Object UnifiedAuditLogIngestionEnabled
}

function Get-IdaMgsku {
  <#
  .SYNOPSIS
    Licences in the tenant (Microsoft 365)
  .NOTES
    Module: Microsoft.Graph
    Reference: https://learn.microsoft.com/en-us/powershell/module/microsoft.graph.identity.directorymanagement/get-mgsubscribedsku
  #>
  [CmdletBinding()]
  param()
  Connect-MgGraph -Scopes 'Organization.Read.All'
  Get-MgSubscribedSku -All | Select-Object SkuPartNumber, ConsumedUnits,
    @{n='Enabled';e={$_.PrepaidUnits.Enabled}}
}

function Get-IdaAzlaw {
  <#
  .SYNOPSIS
    Log Analytics workspaces and retention (Monitoring)
  .NOTES
    Module: Az.OperationalInsights
    Reference: https://learn.microsoft.com/en-us/powershell/module/az.operationalinsights/get-azoperationalinsightsworkspace
  #>
  [CmdletBinding()]
  param()
  Get-AzOperationalInsightsWorkspace |
    Select-Object Name, ResourceGroupName, Location, Sku, RetentionInDays
}

function Get-IdaAzarc {
  <#
  .SYNOPSIS
    Azure Arc-enabled servers (Monitoring)
  .NOTES
    Module: Az.ConnectedMachine
    Reference: https://learn.microsoft.com/en-us/powershell/module/az.connectedmachine/get-azconnectedmachine
  #>
  [CmdletBinding()]
  param()
  Get-AzConnectedMachine | Select-Object Name, Status, OSName, AgentVersion
}

function Get-IdaAzdcr {
  <#
  .SYNOPSIS
    Data collection rules (Monitoring)
  .NOTES
    Module: Az.Monitor
    Reference: https://learn.microsoft.com/en-us/powershell/module/az.monitor/get-azdatacollectionrule
  #>
  [CmdletBinding()]
  param()
  Get-AzDataCollectionRule | Select-Object Name, Location, Kind
}

function Get-IdaAzsentconn {
  <#
  .SYNOPSIS
    Sentinel data connectors (Monitoring)
  .NOTES
    Module: Az.SecurityInsights
    Some newer connectors are installed from the Content hub and may not all show here. Check the Sentinel health table too.
    Reference: https://learn.microsoft.com/en-us/powershell/module/az.securityinsights/get-azsentineldataconnector
  #>
  [CmdletBinding()]
  param([Parameter(Mandatory)][string]$ResourceGroupName, [Parameter(Mandatory)][string]$WorkspaceName)
  Get-AzSentinelDataConnector -ResourceGroupName $ResourceGroupName -WorkspaceName $WorkspaceName |
    Select-Object Kind, Name
}

function Get-IdaAzpricing {
  <#
  .SYNOPSIS
    Defender for Cloud plans (Monitoring)
  .NOTES
    Module: Az.Security
    Reference: https://learn.microsoft.com/en-us/powershell/module/az.security/get-azsecuritypricing
  #>
  [CmdletBinding()]
  param()
  Get-AzSecurityPricing | Select-Object Name, PricingTier
}

function Get-IdaAuditpol {
  <#
  .SYNOPSIS
    Advanced audit policy in effect (Monitoring)
  .NOTES
    Module: Built in (run as admin)
    Reference: https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/auditpol-get
  #>
  [CmdletBinding()]
  param()
  auditpol /get /category:*
}

function Get-IdaW32tm {
  <#
  .SYNOPSIS
    Time source and sync status (Monitoring)
  .NOTES
    Module: Built in
    Reference: https://learn.microsoft.com/en-us/windows-server/networking/windows-time-service/windows-time-service-tools-and-settings
  #>
  [CmdletBinding()]
  param()
  w32tm /query /status
  w32tm /query /source
}

function Get-IdaRsbackup {
  <#
  .SYNOPSIS
    Azure VM backup items in a vault (Servers)
  .NOTES
    Module: Az.RecoveryServices
    Covers Azure VMs in one vault. On-premises backup products have their own reports; ask for the last restore test as well.
    Reference: https://learn.microsoft.com/en-us/powershell/module/az.recoveryservices/get-azrecoveryservicesbackupitem
  #>
  [CmdletBinding()]
  param([Parameter(Mandatory)][string]$ResourceGroupName, [Parameter(Mandatory)][string]$VaultName)
  $vault = Get-AzRecoveryServicesVault -ResourceGroupName $ResourceGroupName -Name $VaultName
  Get-AzRecoveryServicesBackupItem -BackupManagementType AzureVM -WorkloadType AzureVM -VaultId $vault.ID |
    Select-Object Name, ProtectionStatus, ProtectionState, LastBackupStatus, LastBackupTime
}

function Get-IdaVmtime {
  <#
  .SYNOPSIS
    Hyper-V time sync on each VM (Virtualisation)
  .NOTES
    Module: Hyper-V
    Run on each host and compare with the domain controller list. Follow Microsoft's guidance on time for virtualised domain controllers.
    Reference: https://learn.microsoft.com/en-us/powershell/module/hyper-v/get-vmintegrationservice
  #>
  [CmdletBinding()]
  param()
  Hyper-V\Get-VM | Get-VMIntegrationService -Name 'Time Synchronization' |
    Select-Object VMName, Name, Enabled
}

function Get-IdaExchsrv {
  <#
  .SYNOPSIS
    On-premises Exchange servers and hybrid (Microsoft 365)
  .NOTES
    Module: Exchange Management Shell (on-premises)
    Reference: https://learn.microsoft.com/en-us/powershell/module/exchangepowershell/get-exchangeserver
  #>
  [CmdletBinding()]
  param()
  Get-ExchangeServer | Select-Object Name, ServerRole, Edition, AdminDisplayVersion
  Get-HybridConfiguration
}

function Get-IdaSpotenant {
  <#
  .SYNOPSIS
    SharePoint and OneDrive sharing settings (Microsoft 365)
  .NOTES
    Module: Microsoft.Online.SharePoint.PowerShell
    <admin-url> is the tenant's SharePoint admin centre address. Needs SharePoint admin rights, but only reads settings.
    Reference: https://learn.microsoft.com/en-us/powershell/module/sharepoint-online/get-spotenant
  #>
  [CmdletBinding()]
  param([Parameter(Mandatory)][string]$AdminUrl)
  Connect-SPOService -Url $AdminUrl
  Get-SPOTenant |
    Select-Object SharingCapability, OneDriveSharingCapability, DefaultSharingLinkType, RequireAnonymousLinksExpireInDays
}

# This is not a government website and is not affiliated with or endorsed by NCSC, the Cabinet Office or any UK government department.
