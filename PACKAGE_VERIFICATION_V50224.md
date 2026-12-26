# Package verification

V5.02.23 FULL baseline SHA-256: `8917cd2c183c11a058a9dad19d6972f1b29843899a015c0ea0218e9647905284`.

The packager compared every path and its uncompressed SHA-256 between the V5.02.24 FULL archive and the V5.02.23 baseline overlaid with UPGRADE. It checked both ZIPs for CRC errors and duplicate paths and verified the reconstructed split archive against FULL. The UPGRADE ZIP contains only added or modified files. No files are deleted.

To verify from the release directory:

```sh
shasum -a 256 -c SHA256SUMS.txt
unzip -tq KeySuite_V5.02.24_FULL.zip
unzip -tq KeySuite_V5.02.24_UPGRADE.zip
```

If transferring in parts, keep all three numbered parts in one directory. Verify the part hashes before reconstructing. Write to a new output filename so an existing FULL file is preserved.

```sh
awk '$2 ~ /\.part0[123]$/ { print }' SHA256SUMS.txt | shasum -a 256 -c -
cat KeySuite_V5.02.24_FULL.zip.part01 KeySuite_V5.02.24_FULL.zip.part02 KeySuite_V5.02.24_FULL.zip.part03 > KeySuite_V5.02.24_FULL.reconstructed.zip
shasum -a 256 KeySuite_V5.02.24_FULL.reconstructed.zip
unzip -tq KeySuite_V5.02.24_FULL.reconstructed.zip
```

Compare the reconstruction hash with the FULL entry in the checksum file. Each numbered part is at most 30 MiB.
