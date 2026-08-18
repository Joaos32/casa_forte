export const env = {
  authProvider: "local",
  awsRegion: "us-east-1",
  cognitoUserPoolId: "us-east-1_NdPk00MVJ",
  cognitoUserPoolClientId: "44fk3gn1a6bg4nanpc1ajcpsn3",
  apiBaseUrl: "http://192.168.1.105:3333",
  supportWhatsAppPhone: "",
  demoUsers: [
    {
      username: "maria.silva@email.com",
      password: "CasaForte#2026",
      displayName: "Maria Silva",
      userId: "demo-client-maria-silva"
    },
    {
      username: "cliente.teste@example.com",
      password: "CasaForte#2026",
      displayName: "Cliente Teste",
      userId: "demo-client-test-web"
    },
    {
      username: "george.lira@casaforteturismo.com.br",
      password: "CasaForte#2026",
      displayName: "George Lira",
      userId: "demo-admin-george"
    },
    {
      username: "vendedor@casaforteturismo.com.br",
      password: "CasaForte#2026",
      displayName: "Consultor Casa Forte",
      userId: "demo-seller-casa-forte"
    }
  ],
  demoUser: {
    enabled: true,
    username: "cliente.teste@casaforte.local",
    password: "CasaForte#2026",
    displayName: "Cliente Teste",
    userId: "demo-client-test-local"
  }
};
