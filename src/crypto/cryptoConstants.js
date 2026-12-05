/**
 * @file cryptoConstants.js
 * @description Standardized cryptographic parameters for Web Crypto API.
 * Strict adherence to AES-256-GCM, RSA-OAEP (SHA-256), ECDSA (P-256, SHA-256), and PBKDF2.
 */

export const PROTOCOL_VERSION = '1.0.0';

export const CRYPTO_ALGORITHMS = Object.freeze({
  // Symmetric Content Encryption
  SYMMETRIC: {
    name: 'AES-GCM',
    length: 256, // 256-bit AES
    ivByteLength: 12, // 96-bit standard IV for GCM
    tagLength: 128 // 128-bit authentication tag
  },

  // Asymmetric Key Encapsulation (Recipient District Hospital Public/Private Key)
  KEY_ENCAPSULATION: {
    name: 'RSA-OAEP',
    modulusLength: 2048, // 2048-bit (standard browser support)
    publicExponent: new Uint8Array([0x01, 0x00, 0x01]), // 65537
    hash: { name: 'SHA-256' }
  },

  // Digital Signatures (Originating PHC Public/Private Identity Key)
  DIGITAL_SIGNATURE: {
    name: 'ECDSA',
    namedCurve: 'P-256', // NIST P-256 / secp256r1
    hash: { name: 'SHA-256' }
  },

  // Local Credential & Private Key Wrapping (PIN/Passphrase to Wrapping Key)
  KEY_DERIVATION: {
    name: 'PBKDF2',
    hash: 'SHA-256',
    iterations: 100000, // OWASP recommended minimum for PBKDF2-HMAC-SHA256
    saltByteLength: 16 // 128-bit cryptographic salt
  },

  // Wrapped Key Format for Storage in IndexedDB
  KEY_WRAPPING: {
    name: 'AES-GCM',
    length: 256,
    ivByteLength: 12,
    tagLength: 128
  }
});

export const KEY_USAGES = Object.freeze({
  AES_CONTENT: ['encrypt', 'decrypt'],
  RSA_ENVELOPE_ENCRYPT: ['wrapKey', 'encrypt'],
  RSA_ENVELOPE_DECRYPT: ['unwrapKey', 'decrypt'],
  ECDSA_SIGN: ['sign'],
  ECDSA_VERIFY: ['verify'],
  PIN_DERIVATION: ['deriveKey', 'deriveBits'],
  STORAGE_WRAPPING: ['wrapKey', 'unwrapKey', 'encrypt', 'decrypt']
});

export const ALGORITHM_IDENTIFIERS = Object.freeze({
  SYMMETRIC: 'AES-256-GCM',
  KEY_ENCAPSULATION: 'RSA-OAEP-SHA256',
  SIGNATURE: 'ECDSA-P256-SHA256'
});

/**
 * Bumping KEY_SEED_VERSION forces automatic browser IndexedDB migration
 * of default demo facility keys without clearing user clinical data.
 */
export const KEY_SEED_VERSION = '2026-12-shared-demo-v1';

/**
 * Deterministic pre-provisioned JWK keypairs for default demonstration facilities.
 * Ensures cross-device air-gap QR handoffs (e.g., laptop PHC -> mobile Hospital)
 * share identical Trust Directory public keys and matching facility private keys.
 * Custom facilities and Admin key rotations continue generating fresh Web Crypto keys.
 */
export const DEMO_FACILITY_KEYPAIRS = Object.freeze({
  'PHC-DHAR-04': {
    facilityId: 'PHC-DHAR-04',
    facilityName: 'Dhar Primary Health Centre',
    facilityType: 'PRIMARY_HEALTH_CENTRE',
    signingPublicKeyJwk: {
      key_ops: ['verify'],
      ext: true,
      kty: 'EC',
      x: 'KCsyC5_ub8bw_e6hmubU_xaVxboxn_yoE0905SlI2pM',
      y: 'KK22Lf5Meflie7f6kxaXPfFY2V6oZFaKszKkCXvpXYc',
      crv: 'P-256'
    },
    signingPrivateKeyJwk: {
      key_ops: ['sign'],
      ext: true,
      kty: 'EC',
      x: 'KCsyC5_ub8bw_e6hmubU_xaVxboxn_yoE0905SlI2pM',
      y: 'KK22Lf5Meflie7f6kxaXPfFY2V6oZFaKszKkCXvpXYc',
      crv: 'P-256',
      d: 'EgTE2zLYzrqGkgIdVlCXHN2cibtP5H7pJ67Y6nxFqOY'
    },
    encryptionPublicKeyJwk: {
      key_ops: ['wrapKey', 'encrypt'],
      ext: true,
      alg: 'RSA-OAEP-256',
      kty: 'RSA',
      n: 'vWEhV5O3ePBS0nm-MpVKU5F4zfCroxtFIPR6ddoQbAZN1C16osDZ84ciIfhoAKWbOFgEw-PUjJFCioTZ-NOIMkjA57uRfsKbYxHqWQQEIuxi0FQDj9Q9JeFhlYt9E0zZ3lxSqgCVkCohTtxD9Rpn70GeAorWVIJuwCZgrzXht7ab2DZAJMfRTwJ6M2WVhiXgSj2q5CCFHCPsCJNaY23T6Ecn9k4bUDotJ5uSOlJcRxlQ4gdz6gJq_DJSzh1mzXjpHPin9-_BAun2xlJUUqNrrDLOH3omB4giQAKz2aUSpzhKzJyIChCQ5gtF3oqozKogWnq76veFPmTHbrIG9zWOyw',
      e: 'AQAB'
    },
    encryptionPrivateKeyJwk: {
      key_ops: ['unwrapKey', 'decrypt'],
      ext: true,
      alg: 'RSA-OAEP-256',
      kty: 'RSA',
      n: 'vWEhV5O3ePBS0nm-MpVKU5F4zfCroxtFIPR6ddoQbAZN1C16osDZ84ciIfhoAKWbOFgEw-PUjJFCioTZ-NOIMkjA57uRfsKbYxHqWQQEIuxi0FQDj9Q9JeFhlYt9E0zZ3lxSqgCVkCohTtxD9Rpn70GeAorWVIJuwCZgrzXht7ab2DZAJMfRTwJ6M2WVhiXgSj2q5CCFHCPsCJNaY23T6Ecn9k4bUDotJ5uSOlJcRxlQ4gdz6gJq_DJSzh1mzXjpHPin9-_BAun2xlJUUqNrrDLOH3omB4giQAKz2aUSpzhKzJyIChCQ5gtF3oqozKogWnq76veFPmTHbrIG9zWOyw',
      e: 'AQAB',
      d: 'AlJni4tMuvsM9olentWN-OKfmkqke1eBQHj2lhM_E3uwc6HtVjenBQiTAR14wPcz3gfVWTKJfwHuaF5eLHUDfOEn_mXf2YBZ_KC1kS5_PSceD8ZFjaYTEgBh0d9gzFmFWPrFUSKSst4OZ7-ZT-yiLfYBzz3yrkLLlAH5yIdqs_qbyQv5kHXfsiBzTLIeCxGuNbFSw181TOiDqKlrXOTQ7GmXhV_oaGfxhcpIiOoDIYFV2mA-PLafmIis59OmJ2eN6RTsPkx2nj75sWc_5_uguE7Ow31INlkmnFSKTrOipwiE6arOPPxwNkrR2a-GvvF7oRsA-MBrQLOUIwMk2hCb-Q',
      p: '9wQ6fXoKDv8F_OorTcCzRGJtTLK5Nbdvc5ju2a7f2llcpR4vVzpUU-wm4zWFj4qXhVXvzoe02b39mtQvHegBUPdpOY4na7pD_bEfI_cYZQ1KZzgd-4WKDVICRD6O51JzOUxNePldOMQfPqhrJTCTaO3r0hGOu3OejSOt03_r_h8',
      q: 'xERKCRGCUfD5QxDSIm-SstsEpmBCLILRh7JDiOCVCs7KS3pKuyi_mqLBYtKR_4AGekdNq-ZOaa_G08g90pWyscAlRQ36WyWFAvTr-NLe_p4FGaw9T0_GMs6sBDtTGPtIg3Dwy6jSigmpttWV7kX1cm5ZygIf3_wdz7FZvy6DAdU',
      dp: 'Ukt8WRVxiHF6QzqY1ryefOf11hmtDrJgVTjcSnWyaoJfFTurNfpe4d7JTeUk7B-WP3vT-xDHNcvQU-bhE6uZ1Km4ys4LYB6cTEbYQxktbW0yHpVZl9Rzm-B4lNfqsDKN5McBAI7DeggNCMj_eVJnqguqB0CGNvlcF1WNserqaq0',
      dq: 'O2XXaissX5QoO83JaraNlSeHnrqfDE2DECg5HCGruZufyXv3RfEtG6WKFVhY6xRZ4YPW0-FddcrGx61gWG0JqZXXMbDrRc5zFNP-3k0jQ7ebH4vq-ifQeevmT1mM6pCR_4WcumYbYb9O55B4UaZGhB01e1dtQiJQ-1xXJu7yowk',
      qi: 'tm5OtTCDWyJL1m4cwmSTVfVZAmeap80FyXq6n5xhSBdDzz6EO3Ct8-qXLHNuR_Ni1jurYlqhaBQ_Emkt8favK0j95Kuw_AkKf2hQlkF3MGKFTIh4iQM5SVtH9XaH-xpuPfE-sMwTIoWqi_e7y5eaotjWlnYHLIWQ7gNmGBlCo6c'
    }
  },
  'PHC-NALCHHA-02': {
    facilityId: 'PHC-NALCHHA-02',
    facilityName: 'Nalchha Health Sub-Centre',
    facilityType: 'PRIMARY_HEALTH_CENTRE',
    signingPublicKeyJwk: {
      key_ops: ['verify'],
      ext: true,
      kty: 'EC',
      x: 'Gh8tR4g5ShUPR-sq7ekd77-8hs7Jy9MhSEz_d5d9Fso',
      y: 'cZ3QjenKSeuWj0MDybSQRELH9qHl5bqGg5_3cCiLbJ4',
      crv: 'P-256'
    },
    signingPrivateKeyJwk: {
      key_ops: ['sign'],
      ext: true,
      kty: 'EC',
      x: 'Gh8tR4g5ShUPR-sq7ekd77-8hs7Jy9MhSEz_d5d9Fso',
      y: 'cZ3QjenKSeuWj0MDybSQRELH9qHl5bqGg5_3cCiLbJ4',
      crv: 'P-256',
      d: '-jBpJrYPqyFfk0A654Ihx9uOOdgv_xNxBym8f3DFrOA'
    },
    encryptionPublicKeyJwk: {
      key_ops: ['wrapKey', 'encrypt'],
      ext: true,
      alg: 'RSA-OAEP-256',
      kty: 'RSA',
      n: '29H4CEaOm4ruWV1ISRPqZdLhFtQQ-iSo5mFWQXVc4Z8nJu7k1trSEXTafuUVMbUEI5Lqq4n15hnIwQ_N2KszMiaGkM9Vy0bqvQdtJOhrLW8L9WdrUG0Lv0Pujk2GdEOVkUzEh_0FguBMWWj4-iqF0NZTVuRAGCtQc8bMieudFcDvxhU-FB82UBEbo4opkPXIkXiDai2B5WYOlZ5HgPf86D0bMZ4RxJQo_IFLilqx6XUWGmPMZiG9cJV6JhZyvbV2Nz1WouDjzjH21eP_eQPBJ-8QD1UjR8s0VlqjyZtbKzlYpkJEO-6DnrMXLZpPDjRdOZDOV8rKVYE5cFUZSYXV9Q',
      e: 'AQAB'
    },
    encryptionPrivateKeyJwk: {
      key_ops: ['unwrapKey', 'decrypt'],
      ext: true,
      alg: 'RSA-OAEP-256',
      kty: 'RSA',
      n: '29H4CEaOm4ruWV1ISRPqZdLhFtQQ-iSo5mFWQXVc4Z8nJu7k1trSEXTafuUVMbUEI5Lqq4n15hnIwQ_N2KszMiaGkM9Vy0bqvQdtJOhrLW8L9WdrUG0Lv0Pujk2GdEOVkUzEh_0FguBMWWj4-iqF0NZTVuRAGCtQc8bMieudFcDvxhU-FB82UBEbo4opkPXIkXiDai2B5WYOlZ5HgPf86D0bMZ4RxJQo_IFLilqx6XUWGmPMZiG9cJV6JhZyvbV2Nz1WouDjzjH21eP_eQPBJ-8QD1UjR8s0VlqjyZtbKzlYpkJEO-6DnrMXLZpPDjRdOZDOV8rKVYE5cFUZSYXV9Q',
      e: 'AQAB',
      d: 'CaXvIYnbQ4d3C7QU8qQtoxd86rAXKKuIQEhgbVIV6A9AvCw7HhUPqFV9K5mpcvuTeW4-35WYFefm0FZ9vfdRsW9Qc7Wt-dScg_x59WdAIQfhOf22j5qhq9zy8QsFDkBTJcP9UkywO7zVjQ0W9H_-TJrDoKo3B_iKuPIuUxVk2SoAXpCfx_jPjykaP8QmQozogVftFV39uVshUmjOfT-1GvxJIIVMEVNv0UMZ2JRTMAfHXe1H9MoBdPsAkPcgcBp4tGHdnU4Fmn2WLIW7JTxShYLBBMRKnQiSwwTFMOSt0CVR1wGs86J2CZyMabdcRVt4K3B98XTKnsUV9rWHmezKgQ',
      p: '_KwdWzf0L-wHdVAzbjuAWf_b0KyNEJcl6kdquS8lrLJPqetzYKShO-CRtU9B3kCI7n3Bm5saDurs8qEC3E2pudU3kj4Hg8OvUrmR64HlHaUllpkbPhqw7kmZshHBLlvpIXs8eQA1CVNruHpTYGSGK_SMxsex_HKBbNb8y_fYFLU',
      q: '3rcX2Y0haRdOzvbhQNspbGkUfqa_czAuuiDj9QRrzTv9L1gyBrqgGgjxOUHj2YvplTzncNH5pI5ACu1GXnuI1psE1T5j6D_7ChdvKkMU3uMDRoJYvkzQPw4svteAlMYihEypgfYML2WGd3Zg9w28eV2FIVUGxon73NCRdHtWxEE',
      dp: 'PH7M7IkiCtM9GeZg2fSfD21F6NlXUPCPYF9G-x2BrK5oimtYDXx9KgPjfwCB6b-TyV4Mm7_v5kBzCMhqEer6Rwb4rifxzqdsc6cAe912yLlAnaT8s8raL8MpbEv576qLz7tcyC-3gwsZEGshSUPoJ9_-UJ2BTMrxl-iFUCR_9L0',
      dq: 'WnMRhJEEmKGWqAcrxCM914F1iVo_NpDC6WSiL8fz4A4U7T1sU79HdktbbF2OI7Pm0W1CsVcVg_chm05x3b1d_YpHlDMacCBL2_VYeFl2CG85zVDyqZaYnIMtOPRcjA9LxV89GELNABLDYZD6IFu7x65revYFImy3lR4_dIcC3gE',
      qi: '96KzAgaOXFUgGG3sypXRCZ-8d0pS9Bwo0AVyPaPPNKffU2iVYhqE5DDEBLOfZvvGZhhMFW4EdtSkseMqxSS8V0bSaVSK0kMQ2AXIoSKeY51m4CAW2f8eclLSc2rHBWHdeWPi7W6aZWESdVaOM-wJ82C5VSYUiXc8MtAadRxpWbQ'
    }
  },
  'DH-INDORE-01': {
    facilityId: 'DH-INDORE-01',
    facilityName: 'Maharaja Yeshwantrao District Hospital, Indore',
    facilityType: 'DISTRICT_HOSPITAL',
    signingPublicKeyJwk: {
      key_ops: ['verify'],
      ext: true,
      kty: 'EC',
      x: 'hSl4Jl6Add6y4mi5O6znzHFQg-62rUMoRTRxdHvOJ6k',
      y: 'G4_jSnZYvFAr_wrj7vwCuaBrLaJSaBhR_ciFTSpNRgA',
      crv: 'P-256'
    },
    signingPrivateKeyJwk: {
      key_ops: ['sign'],
      ext: true,
      kty: 'EC',
      x: 'hSl4Jl6Add6y4mi5O6znzHFQg-62rUMoRTRxdHvOJ6k',
      y: 'G4_jSnZYvFAr_wrj7vwCuaBrLaJSaBhR_ciFTSpNRgA',
      crv: 'P-256',
      d: '3sOdHv1iqlJWMf0ADUdnGM7cRI3aACxyn6emBKlwSw0'
    },
    encryptionPublicKeyJwk: {
      key_ops: ['wrapKey', 'encrypt'],
      ext: true,
      alg: 'RSA-OAEP-256',
      kty: 'RSA',
      n: 'vN3DfsD-W0H11Q5egAc-zvl-bdsEDNFZyFqFDyiXUpgImArf2aqSPH-qMuEwLdNxcop4VN9dGOjxLyMukJpBgRGKpjuKL4cfM-oq9LBRKgcsbI5zrmAddSTtYy52ysRETHtZtFe3pyqfZ3ZCPJxqSJvXDSXiN-EcPthG76D7-hb5UOUpHSO3Fo1Fdt4YVPRc3obfMZPoPWHBzV0H6RT3ZQT7lgqWA1lez9bv46uFFsXrQc3PwovoI7Fwjq-HYMYc0M3n1ezOjVpNwwlj7GQu4B-cHvpntwWvxnIlhOrXChn_hVs_jLzrSnnHTwC0BKPlUICv7hx95o-VYKLPzAvA3w',
      e: 'AQAB'
    },
    encryptionPrivateKeyJwk: {
      key_ops: ['unwrapKey', 'decrypt'],
      ext: true,
      alg: 'RSA-OAEP-256',
      kty: 'RSA',
      n: 'vN3DfsD-W0H11Q5egAc-zvl-bdsEDNFZyFqFDyiXUpgImArf2aqSPH-qMuEwLdNxcop4VN9dGOjxLyMukJpBgRGKpjuKL4cfM-oq9LBRKgcsbI5zrmAddSTtYy52ysRETHtZtFe3pyqfZ3ZCPJxqSJvXDSXiN-EcPthG76D7-hb5UOUpHSO3Fo1Fdt4YVPRc3obfMZPoPWHBzV0H6RT3ZQT7lgqWA1lez9bv46uFFsXrQc3PwovoI7Fwjq-HYMYc0M3n1ezOjVpNwwlj7GQu4B-cHvpntwWvxnIlhOrXChn_hVs_jLzrSnnHTwC0BKPlUICv7hx95o-VYKLPzAvA3w',
      e: 'AQAB',
      d: 'Cddy8YYEPqt4ohzThF3VLPsZnaOHxI2qpG2WOOApHLb5FsgOSK0CQTywtWHq-aBYicWcbUkcZjOfe5DVX7u-fms7iBSToOJI0SEeEnilYvpTRefD94oLpEEDotwP6vbkBjgGnc3Gy8bTiNtgVTnjXJvMh3_PXwLXJB9vXDCGhGrFsPq6k6qD-g55QIU8XZ_GCuK7MNHOnZElVKEXGz7Li3Z7IU8vnGl0aJkXGUfTkc_0NMnb8VKmaqfS7Bo6AUz_E6UKBqHXZNp0tVJiU5rd47O3mqHzYP92ReKEVkFCcnB9IhWZzagsvVpqwMIgqEvmIVYrE_QUUbglcXE49vi6fQ',
      p: '3_2ieKnphZPFAavGcuFBohWX42JDThdrMKADrlCoizeoVV4QFtVqZGwRCp4w2lx6_O9lXylrskRL2ErZ7ggCS_mK0BtB3pXsYTV1xc8oxYNpcxK1tOLdQamLpTl6XAr2QC32o5ozF8rFTGZhZEY3deoWgvq-JdDgKQhKK9d1SwU',
      q: '19sm78FVzETgJXNkRkXhtLe50TX5yL4YkOLFkcIxc47sWmfuO-S-owNhTWuS6nj-pa-rI4tRR7yOAp3pPUdU-PoJLQBdBDIk9MtyYsHo1CLuxoaLUgTZdk_ZSXoZqt2rb5836CTQjWpaoUazUfpCjr_58Vrc45IzM_AQy9IciZM',
      dp: 'Eyx4_e89iCuwD4aOxEK4BZHnoJVGwaaLjGwGJKPO6avoAva8VdgK9XGyu7_y2p5UANbVTKIVD_t8qpUttoyE9c_0q__JUa5vv5p97GLhUJcBLdKKL2PEINzMkWYsLTja_39vv21xtjWrUfDpoVXJZZSWPLwODtqkdZ66Cqq05ak',
      dq: 'EgDLPI_pcgIEl9sJ7_qAGqyAKPzRenawYdUoGUITEcpH2Dp22jP32my7vtNMC5ZP1s3R_kLuYodNaNZ2z4-VfLaN8VzoZSMxheE6BxaZLqhDNfeewxZ4dK-wNbqjTWbzl3m2FfyMEF9gc7cL2bh_uJw2YnTrm2dkMd7B5938V1U',
      qi: 'B5ObZMEZ1c4Gj8AYtthmcjG3c0pzAg-qHLdNeOu251Qtoa8UVNxxbxowX86X1blchaPctYSWcolNNQSqZAiFz4zDDWh-iHFn86j7LvSZfGjqPN_2ql3GgcC7qyZ38O5P1VAjEynDCwvB_PdhXRmlhdbV4ajasmjn04Xyvjucnhc'
    }
  }
});
