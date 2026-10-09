import assert from "assert";

// Logic reproduction of webhook contact resolution
function resolveContactCreation({
  existingContact,
  profileName,
}: {
  existingContact?: { id: string; name: string | null } | null;
  profileName: string | null | undefined;
}) {
  const rawProfile = profileName ? profileName.trim() : "";
  const hasValidProfileName = Boolean(
    rawProfile &&
    rawProfile.toLowerCase() !== "unnamed contact" &&
    rawProfile.toLowerCase() !== "whatsapp user"
  );

  let contactAction: "create" | "update" | "none" = "none";
  let savedName: string | null = null;

  if (!existingContact) {
    if (hasValidProfileName) {
      contactAction = "create";
      savedName = rawProfile;
    }
  } else {
    if (hasValidProfileName && (!existingContact.name || existingContact.name === "WhatsApp User")) {
      contactAction = "update";
      savedName = rawProfile;
    }
  }

  return { contactAction, savedName };
}

function runTests() {
  console.log("🧪 Testing Inbound Contact Resolution Logic");

  // Case 1: Unknown sender, no profile name provided -> DO NOT SAVE
  const case1 = resolveContactCreation({
    existingContact: null,
    profileName: null,
  });
  assert.strictEqual(case1.contactAction, "none", "Should NOT create contact when profileName is null");
  assert.strictEqual(case1.savedName, null);
  console.log("✅ Case 1 passed: Unknown sender with null profileName is NOT saved to contacts");

  // Case 2: Unknown sender, empty/whitespace profile name -> DO NOT SAVE
  const case2 = resolveContactCreation({
    existingContact: null,
    profileName: "   ",
  });
  assert.strictEqual(case2.contactAction, "none", "Should NOT create contact when profileName is whitespace");
  console.log("✅ Case 2 passed: Unknown sender with empty profileName is NOT saved to contacts");

  // Case 3: Unknown sender, placeholder name ("Unnamed Contact") -> DO NOT SAVE
  const case3 = resolveContactCreation({
    existingContact: null,
    profileName: "Unnamed Contact",
  });
  assert.strictEqual(case3.contactAction, "none", "Should NOT create contact when profileName is 'Unnamed Contact'");
  console.log("✅ Case 3 passed: Unknown sender with 'Unnamed Contact' placeholder is NOT saved to contacts");

  // Case 4: Unknown sender, valid profile name ("Alice Smith") -> SAVE TO CONTACTS
  const case4 = resolveContactCreation({
    existingContact: null,
    profileName: "Alice Smith",
  });
  assert.strictEqual(case4.contactAction, "create", "Should create contact when valid profileName is present");
  assert.strictEqual(case4.savedName, "Alice Smith");
  console.log("✅ Case 4 passed: Unknown sender with valid profileName is saved to contacts");

  // Case 5: Existing contact without name, valid profile name arrives -> UPDATE CONTACT
  const case5 = resolveContactCreation({
    existingContact: { id: "123", name: null },
    profileName: "Bob Builder",
  });
  assert.strictEqual(case5.contactAction, "update", "Should update existing unnamed contact with new profileName");
  assert.strictEqual(case5.savedName, "Bob Builder");
  console.log("✅ Case 5 passed: Existing contact without name is updated when profileName arrives");

  // Case 6: Existing contact already has custom name, inbound message arrives without profile name -> KEEP AS IS
  const case6 = resolveContactCreation({
    existingContact: { id: "123", name: "Custom Name" },
    profileName: null,
  });
  assert.strictEqual(case6.contactAction, "none", "Should keep existing contact as is without change");
  console.log("✅ Case 6 passed: Existing contact with custom name is preserved");

  console.log("\n🎉 All 6 test cases passed successfully!");
}

runTests();
