<#
.SYNOPSIS
  Read-only discovery commands from the GOV Assured Post-Quantum Cryptography Discovery & Assessment reference model.
.DESCRIPTION
  Dot-source this file to define the functions:   . .\pqc-discovery-readonly.ps1
  Nothing runs when the file is loaded. Each function only reads configuration
  Run with a read-only account, agree it with the system owner first,
  and keep the output as evidence with the date and the account used.
  List the functions with:   Get-Command Get-Pqc*
.NOTES
  Needs the module named in each function (RSAT, Az, Microsoft Graph, PowerCLI). Microsoft Graph functions assume
  Connect-MgGraph has been run with read-only scopes, for example Directory.Read.All and Policy.Read.All.
  Az functions assume Connect-AzAccount with Reader access. Review every command before running it.
#>

function Get-PqcTlsver {
  <#
  .SYNOPSIS
    Offered TLS versions on a Windows service (Transport)
  .NOTES
    Module: TLS (Windows)
    Shows cipher suites registered on the computer, not a full server scan. Confirm offered protocol versions on each service with its own configuration or a test handshake. Read-only.
    Reference: https://learn.microsoft.com/en-us/powershell/module/tls/get-tlsciphersuite
  #>
  [CmdletBinding()]
  param()
  Get-TlsCipherSuite | Select-Object Name, Certificate, Exchange, Hash, Protocol
}

function Get-PqcTlsgroups {
  <#
  .SYNOPSIS
    Windows TLS supported groups (including ML-KEM, if present) (Transport)
  .NOTES
    Module: TLS (Windows)
    On current Windows 11 24H2 and Windows Server 2025 builds, post-quantum ML-KEM groups may be present but disabled by default. Check Microsoft Learn for the supported-groups article and the cmdlets that apply to your build. Read-only.
    Reference: https://learn.microsoft.com/en-us/windows/win32/secauthn/tls-supported-groups-in-windows-11-24h2-and-later
  #>
  [CmdletBinding()]
  param()
  Get-TlsEccCurve | Select-Object Name, Tls12, Tls13
}

function Get-PqcAzmintls {
  <#
  .SYNOPSIS
    Minimum TLS version on an App Service (Transport)
  .NOTES
    Module: Az.Websites
    Inspect the site configuration for the minimum TLS version. Hybrid key exchange on App Service is platform-managed and may not appear as a customer setting. Read-only.
    Reference: https://learn.microsoft.com/en-us/azure/app-service/tls-minimum-version
  #>
  [CmdletBinding()]
  param([Parameter(Mandatory)][string]$ResourceGroupName, [Parameter(Mandatory)][string]$AppName)
  Get-AzWebApp -ResourceGroupName $ResourceGroupName -Name $AppName |
    Select-Object Name, HttpsOnly, SiteConfig
}

function Get-PqcAzfront {
  <#
  .SYNOPSIS
    Front Door profiles and custom domains (Transport)
  .NOTES
    Module: Az.FrontDoor
    Use this as a starting list of profiles, then inspect each custom domain's TLS and key-exchange policy in the portal or with the cmdlets for your module version. The client-to-Front Door hop is separate from the origin hop. Read-only.
    Reference: https://learn.microsoft.com/en-us/azure/frontdoor/tls-key-exchange-policy
  #>
  [CmdletBinding()]
  param([Parameter(Mandatory)][string]$ResourceGroupName)
  Get-AzFrontDoorProfile -ResourceGroupName $ResourceGroupName |
    Select-Object Name, ResourceGroupName, Location
}

function Get-PqcCertstore {
  <#
  .SYNOPSIS
    Certificates in the local machine store (PKI)
  .NOTES
    Module: PowerShell
    Local store only. It will not replace a full estate inventory. Do not export private keys. Read-only.
    Reference: https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/certutil
  #>
  [CmdletBinding()]
  param()
  Get-ChildItem -Path Cert:\LocalMachine\My |
    Select-Object Subject, Issuer, NotAfter, HasPrivateKey,
      @{n='SignatureAlgorithm';e={$_.SignatureAlgorithm.FriendlyName}}, Thumbprint
}

function Get-PqcCertutilcmd {
  <#
  .SYNOPSIS
    Certificate store listing (certutil) (PKI)
  .NOTES
    Module: certutil
    Lists certificates in the My store. Do not use -exportpfx or other export-of-secrets switches. Read-only listing.
    Reference: https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/certutil
  #>
  [CmdletBinding()]
  param()
  certutil -store My
}

function Get-PqcVpninv {
  <#
  .SYNOPSIS
    Windows RRAS / remote-access listing (Access)
  .NOTES
    Module: RemoteAccess
    Only applies where the RemoteAccess role is installed. Appliance VPNs need their own inventory. Read-only.
    Reference: https://www.cisecurity.org/controls/secure-configuration-of-enterprise-assets-and-software
  #>
  [CmdletBinding()]
  param()
  Get-RemoteAccess | Select-Object VpnStatus, VpnS2SStatus, DAStatus, SslStatus
}

function Get-PqcSshkex {
  <#
  .SYNOPSIS
    Offered SSH key-exchange algorithms on this host (Access)
  .NOTES
    Module: OpenSSH (optional)
    Reports what this OpenSSH client build knows about, not what every server offers. Confirm on each server. Read-only.
    Reference: https://www.ncsc.gov.uk/blogs/cryptographic-agility-part-of-your-pqc-migration
  #>
  [CmdletBinding()]
  param()
  if (Get-Command ssh -ErrorAction SilentlyContinue) { ssh -Q kex; ssh -Q key } else { 'ssh client not on this PATH' }
}

function Get-PqcCodesigninv {
  <#
  .SYNOPSIS
    Code-signing certificates in the local store (Signing)
  .NOTES
    Module: PowerShell
    Local certificates only. It will not find keys held solely in an HSM or a build system. Do not export private keys. Read-only.
    Reference: https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/certutil
  #>
  [CmdletBinding()]
  param()
  Get-ChildItem -Path Cert:\LocalMachine\My, Cert:\CurrentUser\My -ErrorAction SilentlyContinue |
    Where-Object { $_.EnhancedKeyUsageList.FriendlyName -match 'Code Signing' } |
    Select-Object Subject, Issuer, NotAfter, Thumbprint
}

function Get-PqcKvlist {
  <#
  .SYNOPSIS
    Azure Key Vault list in a subscription (Keys)
  .NOTES
    Module: Az.KeyVault
    Lists vaults, not secrets. Do not dump secret values. Follow with a key listing (names and types only) if you have read rights. Read-only.
    Reference: https://learn.microsoft.com/en-us/azure/key-vault/general/overview
  #>
  [CmdletBinding()]
  param()
  Get-AzKeyVault | Select-Object VaultName, ResourceGroupName, Location, Sku
}

function Get-PqcLibinv {
  <#
  .SYNOPSIS
    Loaded modules that often implement TLS or crypto (Applications)
  .NOTES
    Module: PowerShell
    A rough local hint only, not a complete software bill of materials. Some processes will deny module inspection. Read-only.
    Reference: https://www.ncsc.gov.uk/blogs/cryptographic-agility-part-of-your-pqc-migration
  #>
  [CmdletBinding()]
  param()
  Get-Process | ForEach-Object {
    try { $_.Modules | Where-Object { $_.ModuleName -match 'schannel|bcrypt|nss|libssl|libcrypto|openssl' } |
      Select-Object FileName, FileVersion, @{n='Process';e={$_.ModuleName}} } catch { }
  } | Sort-Object FileName -Unique
}

function Get-PqcInvent {
  <#
  .SYNOPSIS
    Starter questions for a manual inventory row (Inventory)
  .NOTES
    Module: Process (no cmdlet)
    Use the downloadable inventory templates. Do not put private keys or classified detail in a shared copy.
    Reference: https://www.ncsc.gov.uk/guidance/pqc-migration-timelines
  #>
  [CmdletBinding()]
  param()
  # Not a cmdlet. For each asset record: name, location, owner role,
  # crypto use (TLS, VPN, SSH, PKI, signing, keys, data, device, supplier),
  # protocol, key-establishment algorithm, signature algorithm,
  # data longevity in years, priority (act now / accelerated / later),
  # PQC support (none / planned / hybrid / PQC), vendor and version.
  # Use downloads/crypto-inventory.csv or the CBOM-style JSON template.
}

# This is not a government website and is not affiliated with or endorsed by NCSC, the Cabinet Office or any UK government department.
